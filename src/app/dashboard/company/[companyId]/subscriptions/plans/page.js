'use client'

import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'
import supabase from '@/config/supabaseClient'
import BundleCard from '@/components/subscriptions/bundle-card'
import CapacityControls, { QUANTITY_COPY, QUANTITY_DEFAULTS } from '@/components/subscriptions/capacity-controls'
import BranchCoveragePicker from '@/components/subscriptions/branch-coverage-picker'
import SubscriptionSummary from '@/components/subscriptions/subscription-summary'
import StartFreeTrialDialog from '@/components/subscriptions/start-free-trial-dialog'
import PaymentMethodSelector, { DEFAULT_PAYMENT } from '@/components/subscriptions/payment-method-selector'
import { callBillingFunction, formatDate, intervalUnit } from '@/components/subscriptions/billing-api'
import { formatCurrency } from '@/components/modules/procurement/dummy-data'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const BRANCH_LIMIT_KEY = 'branches.max_count'

const BLOCKED_MESSAGES = {
  already_subscribed: 'This company already has an active subscription. Use Change plan instead.',
  auto_renew_on: 'Auto-renew is on for this subscription, so there is nothing to renew yet.',
  nothing_to_change: 'There is no active paid subscription to change.',
  nothing_to_pay: 'Add a module, or add branches, staff or warehouses. With nothing added there is nothing to pay.',
  promo_invalid: 'That promo code cannot be used.',
  coverage_missing: 'Choose at least one branch for every branch-level module.',
}

// The same selection always gives the same key, so "did anything change?" is a simple comparison.
const selectionKey = (ids, limitSelections, interval) =>
  JSON.stringify([[...ids].sort(), Object.entries(limitSelections || {}).sort(), interval])

// Coverage key: the same choice always gives the same string. Only branch-level modules count.
const coverageKey = (bundleList, cov) =>
  JSON.stringify(
    bundleList
      .filter((b) => b.branchLevel)
      .map((b) => [b.id, [...(cov?.[b.id]?.ids || [])].sort(), cov?.[b.id]?.slots || 0])
      .sort()
  )

export default function PlansPage() {
  const { u, companyId } = useParams()

  const [bundles, setBundles] = useState([])
  const [limits, setLimits] = useState({})
  const [tiersByKey, setTiersByKey] = useState({})
  const [selectedIds, setSelectedIds] = useState([])
  const [values, setValues] = useState({})
  const [billingInterval, setBillingInterval] = useState('monthly') // 'monthly' | 'annual'
  const [preview, setPreview] = useState(null)
  const [currency, setCurrency] = useState('USD')
  const [currencyRows, setCurrencyRows] = useState([])
  const [pricing, setPricing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const [mode, setMode] = useState('new') // 'new' | 'change' | 'renew'
  const [liveSub, setLiveSub] = useState(null)
  const [liveTrial, setLiveTrial] = useState(null) // a running free trial, replaced when a paid plan starts
  const [renewSub, setRenewSub] = useState(null)
  const [campaign, setCampaign] = useState(null)
  const [payment, setPayment] = useState(DEFAULT_PAYMENT)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [promoInput, setPromoInput] = useState('')
  const [promoCode, setPromoCode] = useState('') // the code being applied; changes only on Apply / Remove
  const [branches, setBranches] = useState([]) // [{ id, name, isheadoffice }]
  const [coverage, setCoverage] = useState({}) // { [bundleId]: { ids: [branchId], slots: n } }
  const [liveCoverage, setLiveCoverage] = useState(null) // what the running plan covers; null = old plan without coverage
  const getCurrencySymbol = (code) => currencyRows.find((row) => row.code === code)?.symbol || ''

  useEffect(() => {
    async function loadCatalog() {
      setLoading(true)

      const renewId = new URLSearchParams(window.location.search).get('renew')

      const [
        { data: bundleRows },
        { data: bundleModuleRows },
        { data: bundleLimitRows },
        { data: live },
        { data: renewRow },
        { data: overview },
        { data: currencies, error: currencyError },
        { data: coverageInfo, error: coverageError },
      ] = await Promise.all([
        supabase.from('subscription_bundles').select('*').order('sort_order'),
        supabase.from('bundle_modules').select('bundle_id, module_key, modules(name, branchlevel)'),
        supabase
          .from('bundle_limits')
          // Only active limits are offered. Hiding a limit = limit_keys.is_active = false.
          .select('bundle_id, default_value_numeric, limit_keys!inner(id, key, name, unit, value_type, measurement, is_active, unit_price, free_units, max_units)')
          .eq('limit_keys.is_active', true),
        supabase
          .from('subscriptions')
          .select('*')
          .eq('company_id', companyId)
          .in('status', ['active', 'trialing', 'past_due'])
          .maybeSingle(),
        renewId
          ? supabase.from('subscriptions').select('*').eq('id', renewId).eq('company_id', companyId).maybeSingle()
          : Promise.resolve({ data: null }),
        supabase.rpc('get_billing_overview', { p_company_id: companyId }),
        supabase.from('currencies').select('code, symbol'),
        supabase.rpc('get_subscription_coverage', { p_company_id: companyId }),
      ])

      if (coverageError) {
        console.error('Failed to load branch coverage:', coverageError)
        toast.error('Could not load your branches.', { id: 'subscription-coverage-error' })
      }

      if (currencyError) {
        console.error('Failed to load currency symbols:', currencyError)
        toast.error('Could not load currency symbols.', { id: 'subscription-currency-error' })
      }
      setCurrencyRows(currencies || [])

      const modulesByBundle = {}
      const branchLevelByBundle = {}
      ;(bundleModuleRows || []).forEach((row) => {
        modulesByBundle[row.bundle_id] = modulesByBundle[row.bundle_id] || []
        modulesByBundle[row.bundle_id].push(row.modules?.name || row.module_key)
        if (row.modules?.branchlevel) branchLevelByBundle[row.bundle_id] = true
      })

      const limitKeysByBundle = {}
      const limitsMap = {}
      const defaultsByKey = {}
      ;(bundleLimitRows || []).forEach((row) => {
        const key = row.limit_keys.key
        limitKeysByBundle[row.bundle_id] = limitKeysByBundle[row.bundle_id] || []
        limitKeysByBundle[row.bundle_id].push(key)
        limitsMap[key] = {
          limitKeyId: row.limit_keys.id,
          name: row.limit_keys.name,
          unit: row.limit_keys.unit,
          valueType: row.limit_keys.value_type,
          measurement: row.limit_keys.measurement,
          // Set for branches, staff and extra warehouses: bought one unit at a time.
          unitPrice: row.limit_keys.unit_price === null ? null : Number(row.limit_keys.unit_price),
          maxUnits: row.limit_keys.max_units,
        }
        if (defaultsByKey[key] === undefined) {
          defaultsByKey[key] = row.limit_keys.unit_price === null ? row.default_value_numeric : 0
        }
      })

      const mappedBundles = (bundleRows || []).map((b) => ({
        id: b.id,
        key: b.key,
        name: b.name,
        description: b.description,
        base_price: Number(b.base_price),
        currency: b.currency,
        status: b.status,
        modules: modulesByBundle[b.id] || [],
        branchLevel: Boolean(branchLevelByBundle[b.id]),
        limitKeys: limitKeysByBundle[b.id] || [],
      }))

      const limitKeyIds = Object.values(limitsMap).map((l) => l.limitKeyId)
      const { data: tierRows } = await supabase
        .from('limit_tiers')
        .select('limit_key_id, tier_index, step_value, price_delta')
        .in('limit_key_id', limitKeyIds)
        .order('tier_index')

      const idToKey = Object.fromEntries(Object.entries(limitsMap).map(([key, v]) => [v.limitKeyId, key]))
      const tiersMap = {}
      ;(tierRows || []).forEach((row) => {
        const key = idToKey[row.limit_key_id]
        tiersMap[key] = tiersMap[key] || []
        tiersMap[key].push({ tierIndex: row.tier_index, value: row.step_value, priceDelta: Number(row.price_delta) })
      })

      // Which flow is this? Renewing an earlier plan, changing a paid plan that is running, or a first purchase.
      const livePaid = live && live.status !== 'trialing' && Number(live.amount) > 0 ? live : null
      const nextMode = renewRow ? 'renew' : livePaid ? 'change' : 'new'
      const source = renewRow ?? livePaid // the subscription whose composition we start from

      let nextValues = Object.fromEntries(Object.entries(defaultsByKey).map(([key, val]) => [key, val]))
      let nextIds = []
      let nextInterval = 'monthly'
      const selection = source?.selection
      if (source && Array.isArray(selection?.bundle_ids)) {
        nextIds = selection.bundle_ids
        nextInterval = source.billing_interval || selection.billing_interval || 'monthly'
        Object.entries(limitsMap).forEach(([key, meta]) => {
          const picked = selection.limit_selections?.[meta.limitKeyId]
          if (meta.unitPrice !== null) {
            nextValues[key] = Math.max(0, Math.floor(Number(picked ?? 0)))
            return
          }
          const tierValue = (tiersMap[key] || []).find((t) => t.tierIndex === picked)?.value
          if (tierValue !== undefined) nextValues[key] = tierValue
        })
      }

      if (renewId && !renewRow) toast.error('That subscription could not be found to renew.')

      // Coverage: the running (or renewed) plan's own choice, otherwise every branch the company has today.
      const branchList = coverageInfo?.branches || []
      const storedCoverage = source ? coverageInfo?.live_coverage ?? null : null
      const startCoverage = {}
      mappedBundles
        .filter((b) => b.branchLevel && nextIds.includes(b.id))
        .forEach((b) => {
          const stored = storedCoverage?.[b.id]
          startCoverage[b.id] = stored
            ? { ids: stored.branch_ids || [], slots: stored.slots || 0 }
            : { ids: branchList.map((br) => br.id), slots: 0 }
        })
      setBranches(branchList)
      setCoverage(startCoverage)
      setLiveCoverage(livePaid ? storedCoverage ?? null : null)
      setBundles(mappedBundles)
      setLimits(limitsMap)
      setTiersByKey(tiersMap)
      setValues(nextValues)
      setSelectedIds(nextIds)
      setBillingInterval(nextInterval)
      setLiveSub(livePaid)
      setLiveTrial(live && live.status === 'trialing' ? live : null)
      setRenewSub(renewRow)
      setMode(nextMode)
      setCampaign(overview?.campaign ?? null)
      setLoading(false)
    }

    loadCatalog()
  }, [companyId])

  const selectedBundles = useMemo(() => bundles.filter((b) => selectedIds.includes(b.id)), [bundles, selectedIds])
  const selectedLimitKeys = useMemo(
    () => [...new Set(selectedBundles.flatMap((b) => b.limitKeys))],
    [selectedBundles]
  )
  // What the summary lists: extra units show as "+3" and only when above zero; tiered limits show their value.
  const selectedValues = useMemo(() => {
    const out = {}
    selectedLimitKeys.forEach((key) => {
      if (limits[key]?.unitPrice !== null && limits[key]?.unitPrice !== undefined) {
        if (Number(values[key]) > 0) out[key] = `+${Number(values[key]).toLocaleString()}`
      } else {
        out[key] = values[key]
      }
    })
    return out
  }, [selectedLimitKeys, values, limits])
  const selectedLimitLabels = useMemo(
    () =>
      Object.fromEntries(
        selectedLimitKeys
          .map((key) => [key, QUANTITY_COPY[key]?.label || limits[key]?.name])
          .filter(([, label]) => Boolean(label))
      ),
    [selectedLimitKeys, limits]
  )

  // Ticking a module that sells capacity starts its steppers at the minimum purchase; unticking resets them.
  const toggleBundle = (id) => {
    const bundle = bundles.find((b) => b.id === id)
    const turningOn = !selectedIds.includes(id)
    setSelectedIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
    if (!bundle) return
    // A branch-level module starts on every branch the company has (Head Office included); any can be unticked.
    if (bundle.branchLevel) {
      setCoverage((current) => {
        const next = { ...current }
        if (turningOn) next[id] = { ids: branches.map((br) => br.id), slots: 0 }
        else delete next[id]
        return next
      })
    }
    setValues((current) => {
      const next = { ...current }
      bundle.limitKeys.forEach((key) => {
        if (limits[key]?.unitPrice === null || limits[key]?.unitPrice === undefined) return
        const floor = key === BRANCH_LIMIT_KEY ? Math.max(0, branches.length - 1) : 0
        next[key] = turningOn ? Math.max(QUANTITY_DEFAULTS[key] ?? 0, floor) : floor
      })
      return next
    })
  }

  // The stepper for extra branches cannot go below the branches that already exist (Head Office is the free one).
  const updateValue = (key, value) => {
    if (key === BRANCH_LIMIT_KEY && Number(value) < branches.length - 1) {
      toast.error(`You already have ${branches.length} branches, so at least ${branches.length - 1} extra must stay.`, {
        id: 'branch-floor',
      })
      value = Math.max(0, branches.length - 1)
    }
    setValues((current) => ({ ...current, [key]: value }))
  }

  // Slot rows = branches the plan allows minus branches that exist. Lowering the stepper removes slots everywhere.
  const slotCount = Math.max(0, 1 + Number(values[BRANCH_LIMIT_KEY] || 0) - branches.length)
  useEffect(() => {
    setCoverage((current) => {
      let changed = false
      const next = {}
      Object.entries(current).forEach(([id, c]) => {
        const slots = Math.min(c.slots || 0, slotCount)
        if (slots !== (c.slots || 0)) changed = true
        next[id] = { ...c, slots }
      })
      return changed ? next : current
    })
  }, [slotCount])

  const branchLevelSelected = useMemo(() => selectedBundles.filter((b) => b.branchLevel), [selectedBundles])
  const buildCoverage = () =>
    Object.fromEntries(
      branchLevelSelected.map((b) => [
        b.id,
        { branch_ids: coverage[b.id]?.ids || [], slots: coverage[b.id]?.slots || 0 },
      ])
    )
  const coverageComplete = branchLevelSelected.every(
    (b) => (coverage[b.id]?.ids?.length || 0) + (coverage[b.id]?.slots || 0) >= 1
  )
  const coverageSig = coverageKey(selectedBundles, coverage)
  // What the running plan covers (an old plan without coverage data covered every branch).
  const liveCoverageFor = (bundleId) =>
    liveCoverage?.[bundleId]
      ? { ids: liveCoverage[bundleId].branch_ids || [], slots: liveCoverage[bundleId].slots || 0 }
      : null

  const buildLimitSelections = () => {
    const limitSelections = {}
    selectedLimitKeys.forEach((key) => {
      const meta = limits[key]
      if (!meta) return
      // Quantity limits send the number of extra units; tiered limits send the tier index.
      if (meta.unitPrice !== null && meta.unitPrice !== undefined) {
        limitSelections[meta.limitKeyId] = Number(values[key] ?? 0)
        return
      }
      const tiers = tiersByKey[key] || []
      const tierIndex = tiers.find((t) => t.value === values[key])?.tierIndex
      if (tierIndex !== undefined) limitSelections[meta.limitKeyId] = tierIndex
    })
    return limitSelections
  }

  // Nothing to pay for if the customer is looking at the plan they already have.
  const unchanged = useMemo(() => {
    if (mode !== 'change' || !liveSub?.selection?.bundle_ids) return false
    const liveBundles = bundles.filter((b) => liveSub.selection.bundle_ids.includes(b.id))
    const liveCov = Object.fromEntries(
      liveBundles
        .filter((b) => b.branchLevel)
        .map((b) => [b.id, liveCoverageFor(b.id) || { ids: branches.map((br) => br.id), slots: 0 }])
    )
    return (
      selectionKey(selectedIds, buildLimitSelections(), billingInterval) ===
        selectionKey(liveSub.selection.bundle_ids, liveSub.selection.limit_selections, liveSub.billing_interval) &&
      coverageSig === coverageKey(liveBundles, liveCov)
    )
  }, [mode, liveSub, selectedIds, values, billingInterval, coverageSig, bundles, branches, liveCoverage]) // eslint-disable-line react-hooks/exhaustive-deps

  // Re-prices on bundle, capacity AND interval change. The database is the only place this math happens:
  // list price, discount, credit days and the renewal price all come back from one call.
  useEffect(() => {
    if (loading) return

    async function fetchPreview() {
      if (mode !== 'renew' && selectedIds.length === 0) {
        setPreview(null)
        return
      }
      if (mode === 'renew' && !renewSub) return

      // A branch-level module with no branch ticked has nothing to price: say so, do not ask the server.
      if (mode !== 'renew' && !coverageComplete) {
        setPreview(null)
        return
      }

      setPricing(true)

      const { data, error } = await supabase.rpc('preview_subscription_checkout', {
        p_company_id: companyId,
        p_bundle_ids: mode === 'renew' ? null : selectedIds,
        p_limit_selections: mode === 'renew' ? null : buildLimitSelections(),
        p_billing_interval: billingInterval,
        p_mode: mode,
        p_renew_from: mode === 'renew' ? renewSub.id : null,
        p_recurring: true,
        p_promo_code: promoCode || null,
        p_coverage: mode === 'renew' ? null : buildCoverage(),
      })

      if (error) {
        console.error('Failed to price the subscription:', error)
        toast.error(error.message || 'Could not work out the price.', { id: 'subscription-price-error' })
        setPreview(null)
      } else if (data) {
        if (data.ok === false) {
          toast.error(BLOCKED_MESSAGES[data.blocked_reason] || 'This checkout is not available right now.', {
            id: 'subscription-blocked',
          })
        }
        if (data.promo_error) {
          toast.error(data.promo_error, { id: 'subscription-promo-error' })
        }
        setPreview(data)
        if (data.currency) setCurrency(String(data.currency))
      }

      setPricing(false)
    }

    const debounce = setTimeout(fetchPreview, 250)
    return () => clearTimeout(debounce)
  }, [loading, mode, selectedIds, values, billingInterval, renewSub, promoCode, coverageSig]) // eslint-disable-line react-hooks/exhaustive-deps

  const startCheckout = async () => {
    setConfirmOpen(false)
    setSubmitting(true)
    try {
      // The checkout is a Supabase Edge Function, not a Next.js route, so it is called through
      // the Supabase client. That sends the signed-in user's token and uses the project URL.
      const data = await callBillingFunction('create-subscription-checkout', {
        company_id: companyId,
        mode,
        billing_interval: billingInterval,
        bundle_ids: mode === 'renew' ? undefined : selectedIds,
        limit_selections: mode === 'renew' ? undefined : buildLimitSelections(),
        renew_from: mode === 'renew' ? renewSub.id : undefined,
        promo_code: promoCode || undefined,
        coverage: mode === 'renew' ? undefined : buildCoverage(),
        provider: payment.provider,
        payment_method: payment.method,
        return_path: `/users/${u}/company/${companyId}/subscriptions`,
      })

      if (!data?.checkout_url) throw new Error('The payment page could not be opened. Please try again.')

      toast.success('Taking you to the secure payment page…')
      window.location.assign(data.checkout_url)
    } catch (err) {
      console.error('Error creating subscription checkout:', err)
      toast.error(err?.message || 'Could not start the checkout.')
      setSubmitting(false)
    }
  }

  const applyPromo = () => {
    const code = promoInput.trim()
    if (!code) {
      toast.error('Type a promo code first.')
      return
    }
    setPromoCode(code)
  }

  const removePromo = () => {
    setPromoCode('')
    setPromoInput('')
  }

  const handleContinue = () => {
    if (mode !== 'renew' && selectedIds.length === 0) {
      toast.error('Choose at least one module first.')
      return
    }
    if (mode !== 'renew' && !coverageComplete) {
      toast.error(BLOCKED_MESSAGES.coverage_missing)
      return
    }
    // Changing a running plan, or buying while a free trial runs, replaces what is running,
    // so the customer sees exactly what happens first.
    if (mode === 'change' || (mode === 'new' && liveTrial)) {
      setConfirmOpen(true)
      return
    }
    startCheckout()
  }

  if (loading) {
    return <div className="py-16 text-center text-sm text-muted-foreground">Loading plans...</div>
  }

  const unit = intervalUnit(billingInterval)
  const title =
    mode === 'change' ? 'Change your plan' : mode === 'renew' ? 'Renew your subscription' : 'Configure your subscription'
  const subtitle =
    mode === 'change'
      ? 'Update modules and capacity. Your unused days carry over to the new plan.'
      : mode === 'renew'
        ? 'Same modules and capacity as before, priced again at today’s rates.'
        : 'Choose modules and capacity for your company.'

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-sm tracking-tight font-bold text-foreground">{title}</h1>
        <p className="text-[11px] tracking-tighter text-muted-foreground">{subtitle}</p>
      </div>

      {campaign && (
        <div className="rounded-lg border border-core/20 bg-core_light px-3 py-2 text-xs text-slate-800">
          <span className="font-semibold">{campaign.name}</span>: {Number(campaign.percent_off)}% off any payment made
          until {formatDate(campaign.ends_at)}. Plans bought on sale don’t auto-renew.
        </div>
      )}

      {mode === 'change' && liveSub && (
        <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
          Current plan: <span className="font-semibold text-foreground">
            {formatCurrency(liveSub.amount, liveSub.currency, getCurrencySymbol(liveSub.currency))}
          </span>
          /{intervalUnit(liveSub.billing_interval)} · runs until {formatDate(liveSub.current_period_end)}
        </div>
      )}

      <div className="inline-flex rounded-lg border border-border bg-muted p-0.5 gap-0.5">
        {['monthly', 'annual'].map((period) => (
          <button
            key={period}
            type="button"
            onClick={() => setBillingInterval(period)}
            className={`px-3 py-1 rounded-md font-semibold text-xs transition-all ${
              billingInterval === period ? 'bg-core text-white shadow' : 'text-muted-foreground hover:text-core'
            }`}
          >
            {period === 'annual' ? 'Annual — save 15%' : 'Monthly'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <main className="space-y-4 lg:col-span-2">
          {mode === 'renew' ? (
            <section className="rounded-lg border border-border bg-card p-4">
              <h2 className="mb-1 text-xs font-semibold uppercase text-muted-foreground">What you are renewing</h2>
              <p className="text-xs text-muted-foreground">
                The modules, capacity and the branches each module covers are copied from your earlier plan as they were. To change
                them, use Change plan after renewing.
              </p>
            </section>
          ) : (
            <section>
              <h2 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Choose modules and capacity</h2>
              <div className="space-y-2">
                {bundles.map((bundle) => {
                  const bundleLimits = Object.fromEntries(
                    bundle.limitKeys.map((key) => [
                      key,
                      {
                        name: limits[key]?.name,
                        unit: limits[key]?.unit,
                        value: values[key],
                        unitPrice: limits[key]?.unitPrice,
                        maxUnits: limits[key]?.maxUnits,
                      },
                    ])
                  )
                  return (
                    <BundleCard key={bundle.id} bundle={bundle} selected={selectedIds.includes(bundle.id)} onToggle={toggleBundle}>
                      {bundle.branchLevel && selectedIds.includes(bundle.id) && (
                        <BranchCoveragePicker
                          bundle={bundle}
                          branches={branches}
                          coverage={coverage[bundle.id]}
                          slotCount={slotCount}
                          lockedIds={mode === 'change' ? liveCoverageFor(bundle.id)?.ids || [] : []}
                          minSlots={mode === 'change' ? liveCoverageFor(bundle.id)?.slots || 0 : 0}
                          onChange={(next) => setCoverage((current) => ({ ...current, [bundle.id]: next }))}
                          currency={currency}
                          currencySymbol={getCurrencySymbol(currency)}
                        />
                      )}
                      {bundle.limitKeys.length > 0 && (
                        <CapacityControls
                          limits={bundleLimits}
                          values={values}
                          tiers={tiersByKey}
                          onChange={updateValue}
                          currency={currency}
                          currencySymbol={getCurrencySymbol(currency)}
                        />
                      )}
                    </BundleCard>
                  )
                })}
              </div>
            </section>
          )}
        </main>

        <div className="space-y-3">
          {mode === 'new' && (
            <div className="rounded-lg border border-border bg-card p-3">
              <p className="mb-2 text-xs text-muted-foreground">Prefer to evaluate first?</p>
              <StartFreeTrialDialog label="Start 7-day free trial" />
            </div>
          )}

          <div className="rounded-lg border border-border bg-card p-3">
            <p className="mb-2 text-xs text-muted-foreground">Have a promo code?</p>
            <div className="flex gap-2">
              <Input
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder="Enter code"
                maxLength={40}
                disabled={Boolean(promoCode)}
              />
              {promoCode ? (
                <Button type="button" variant="outline" onClick={removePromo}>
                  Remove
                </Button>
              ) : (
                <Button type="button" variant="outline" onClick={applyPromo}>
                  Apply
                </Button>
              )}
            </div>
            {promoCode && preview && !preview.promo_error && preview.discount && (
              <p className="mt-2 text-xs text-green-600">
                {preview.discount.name}: {preview.discount.percent_off}% off applied.
              </p>
            )}
            {promoCode && preview?.promo_error && (
              <p className="mt-2 text-xs text-destructive">{preview.promo_error}</p>
            )}
          </div>

          <SubscriptionSummary
            bundles={selectedBundles.map((b) =>
              b.branchLevel
                ? {
                    ...b,
                    name: `${b.name} · ${(coverage[b.id]?.ids?.length || 0) + (coverage[b.id]?.slots || 0)} branch${
                      (coverage[b.id]?.ids?.length || 0) + (coverage[b.id]?.slots || 0) === 1 ? '' : 'es'
                    }`,
                  }
                : b
            )}
            values={selectedValues}
            limitLabels={selectedLimitLabels}
            preview={preview}
            pricing={pricing}
            billingInterval={billingInterval}
            mode={mode}
            currency={currency}
            currencySymbol={getCurrencySymbol(currency)}
            onConfirm={handleContinue}
            loading={submitting}
            disabledReason={
              unchanged
                ? 'This is your current plan. Change something to switch.'
                : mode !== 'renew' && selectedIds.length === 0
                  ? 'Choose at least one module to continue.'
                  : mode !== 'renew' && !coverageComplete
                    ? BLOCKED_MESSAGES.coverage_missing
                  : preview?.blocked_reason === 'nothing_to_pay'
                    ? BLOCKED_MESSAGES.nothing_to_pay
                    : null
            }
          >
            <PaymentMethodSelector value={payment} onChange={setPayment} />
          </SubscriptionSummary>
        </div>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{mode === 'change' ? 'Switch to this plan?' : 'Start your paid plan?'}</DialogTitle>
            <DialogDescription>Please check what happens before you pay.</DialogDescription>
          </DialogHeader>
          {preview?.ok && (
            <ul className="space-y-2 text-sm text-slate-700">
              <li>
                You pay <strong>{formatCurrency(preview.final_amount, currency, getCurrencySymbol(currency))}</strong> now.
              </li>
              <li>
                {mode === 'change'
                  ? 'Your current plan ends as soon as the payment is confirmed.'
                  : `Your free trial ends as soon as the payment is confirmed (it was due to end ${formatDate(liveTrial?.trial_end ?? liveTrial?.end_date)}).`}
              </li>
              <li>
                {mode !== 'change'
                  ? 'Unused trial days are not carried over to the paid plan.'
                  : Number(preview.credit_days) > 0
                    ? `Your unused days carry over: +${preview.credit_days} extra day${Number(preview.credit_days) === 1 ? '' : 's'}.`
                    : 'You have no unused days to carry over.'}
              </li>
              <li>The new plan runs until {formatDate(preview.new_period_end)}.</li>
              <li>
                {preview.is_sale
                  ? 'This is a sale price, so the plan will not auto-renew.'
                  : `It then renews at ${formatCurrency(preview.renewal_price, currency, getCurrencySymbol(currency))}/${unit} until you stop it.`}
              </li>
            </ul>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button className="bg-core text-white hover:bg-core/90" onClick={startCheckout} disabled={submitting}>
              {mode === 'change' ? 'Pay and switch' : 'Pay and start'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}