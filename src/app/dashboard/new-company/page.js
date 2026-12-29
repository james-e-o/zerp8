'use client'

import { useEffect, useState, useContext, useCallback } from 'react'
import supabase from '@/config/supabaseClient'
import { Spinner } from '@/components/ui/spinner'
import { ArrowLeft, ArrowRight, Check, Building2, SlidersHorizontal, ClipboardCheck } from 'lucide-react'
import Link from 'next/link'
import { DataContext } from '@/app/dashboard/pageLayoutProvider'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import ComboDropTemplate from '@/components/combo-drop'
import { cn } from '@/lib/utils'
import { Tabs, TabsTrigger, TabsList, TabsContent } from '@/components/ui/tabs'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import CompanyAllowanceCard from '@/components/company-allowance-card'

export default function NewCompanyPage() {

        const router = useRouter()
        const {data,setData} = useContext(DataContext)
        const [step, setStep] = useState(1)
        const [isLoading,setIsLoading] = useState(false);
        const [checkingName, setCheckingName] = useState(false);
        const [nameExists, setNameExists] = useState(null);
        const [currencies, setCurrencies] = useState([]);
        const [allowance, setAllowance] = useState(null);

        // What the database says about creating the next company (limits, reasons)
        const loadAllowance = useCallback(async () => {
            const { data: result, error } = await supabase.rpc('get_company_creation_status');
            if (error) {
                console.error("Error loading company allowance:", error);
                toast.error(error.message || "Could not check your company allowance");
                return;
            }
            setAllowance(result);
        }, []);

        useEffect(() => { loadAllowance(); }, [loadAllowance]);
        const [formData, setFormData] = useState({
            name: "",
            type: "",
            email: "",
            phone: "",
            country: "",
            industry: "",
            currencies: ["USD"],
            defaultCurrency: "USD",
            taxId: "",
            branchAddress: "",
            branchCity: "",
        });
        const requiredFields = ["name", "email", "currencies", "defaultCurrency", "phone"];

        const handleChange = (e) => {
            setFormData({ ...formData, [e.target.name]: e.target.value });
        };

        // Toggle a currency in the supported list, and keep the default currency
        // valid: it must always be one of the selected currencies.
        const toggleCurrency = (code, checked) => {
            setFormData((prev) => {
                const nextCurrencies = checked
                    ? (prev.currencies.includes(code) ? prev.currencies : [...prev.currencies, code])
                    : prev.currencies.filter((c) => c !== code);

                const nextDefault = nextCurrencies.includes(prev.defaultCurrency)
                    ? prev.defaultCurrency
                    : (nextCurrencies[0] || "");

                return { ...prev, currencies: nextCurrencies, defaultCurrency: nextDefault };
            });
        };

        const nextStep = () => setStep((prev) => Math.min(prev + 1, 3));
        const prevStep = () => setStep((prev) => Math.max(prev - 1, 1));
        const goToStep = (num) => setStep(num);

        const isFormValid = requiredFields.every((field) => {
            if (field === "currencies") return formData.currencies.length > 0;
            return formData[field].trim() !== "";
        })
            && formData.currencies.includes(formData.defaultCurrency) // ✅ default must be one of the selected currencies
            && !nameExists // ✅ also require unique name

            const handleSubmit = async () => {
            if (!isFormValid) {
                toast.error("Please fill in all required fields before submitting.");
                return;
            }

            setIsLoading(true);

            // 1️⃣ Create the company
           const { data: newCompany, error: companyError } = await supabase.rpc('create_company_with_info', {
                p_name: formData.name,
                p_type: formData.type,
                p_email: formData.email,
                p_phone: formData.phone,
                p_country: formData.country,
                p_industry: formData.industry,
                p_currencies: formData.currencies,
                p_default_currency: formData.defaultCurrency,
                p_tax_id: formData.taxId || null,
                p_head_office_address: formData.branchAddress || null,
                p_head_office_city: formData.branchCity || null,
                });

                if (companyError) {
                // The database explains why when a company limit stops the request
                toast.error(companyError.message || "Failed to create company");
                console.error("Error creating company:", companyError);
                loadAllowance();
                setIsLoading(false);
                return;
                }

                toast.success("✨ Company created successfully!");

                // 2️⃣ Refresh owned companies and re-attach badges,
                //    preserving any staff-badged companies already in context
                const { data: owned, error: reloadError } = await supabase
                .from("companies")
                .select("id, name, slug")
                .eq("owner", data.profile.id);

                if (reloadError) {
                toast.error("Unable to refresh data");
                } else {
                const ownedWithBadge = (owned || []).map(c => ({ ...c, badge: 'owner' }))
                const existingStaffCompanies = (data.companies || []).filter(c => c.badge === 'staff')
                setData((prev) => ({ ...prev, companies: [...ownedWithBadge, ...existingStaffCompanies] }));
                }

                router.push(`/dashboard`);
            };

            useEffect(() => {
                if (!formData.name.trim()) {
                    setNameExists(null)
                    return
                }

                const timer = setTimeout(async () => {
                    setCheckingName(true)
                    const { data: existingCompany, error } = await supabase
                        .from("companies")
                        .select("id")
                        .ilike("name", formData.name.trim()) // case-insensitive match
                        .maybeSingle()

                    if (error) {
                        console.error("Error checking company name:", error)
                        setNameExists(null)
                    } else {
                        setNameExists(!!existingCompany)
                    }
                    setCheckingName(false)
                }, 800)

                return () => clearTimeout(timer)
            }, [formData.name])

            useEffect(() => {
                const fetchCompanies = async () => {
                    const { data: owned, error } = await supabase
                        .from("companies")
                        .select("id, name, slug")
                        .eq("owner", data.profile.id);

                    if (error) {
                        console.error("Error fetching companies:", error);
                        setData(prev => ({ ...prev, companies: [] }));
                    } else {
                        const ownedWithBadge = (owned || []).map(c => ({ ...c, badge: 'owner' }))
                        setData(prev => {
                            const existingStaffCompanies = (prev.companies || []).filter(c => c.badge === 'staff')
                            return { ...prev, companies: [...ownedWithBadge, ...existingStaffCompanies] }
                        });
                    }
                };

                if (data.profile) {
                    fetchCompanies();
                }
            }, [data.profile, setData]);

            // Fetch available currencies from database
            useEffect(() => {
                const fetchCurrencies = async () => {
                    const { data: currenciesData, error } = await supabase
                        .from("currencies")
                        .select("code, name, flag")
                        .order("code");

                    if (error) {
                        console.error("Error fetching currencies:", error);
                        setCurrencies([]);
                    } else {
                        setCurrencies(currenciesData || []);
                    }
                };

                fetchCurrencies();
            }, []);




  // Blocked by the company limits: explain exactly why instead of showing the form
  if (allowance && !allowance.allowed) {
    return (
      <div className="flex font-WixMade inset-0 bg-neutral-500 shadow-md absolute z-40">
        <div className="bg-armylight flex border-zinc-400 border absolute inset-2 justify-center p-12 overflow-auto rounded-lg">
          <div className="w-full max-w-xl h-fit">
            <div className="p-8 rounded-2xl bg-white shadow-lg">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 mb-2">Create a new company</h1>
                  <p className="text-sm text-slate-600">You can not add another company just yet.</p>
                </div>
                <Link href={`/dashboard`}>
                  <Button variant={'outline'} className="text-neutral-500 h-7 hover:text-black text-xs">✕</Button>
                </Link>
              </div>
              <CompanyAllowanceCard status={allowance} onChanged={loadAllowance} />
              <div className="mt-6 flex justify-end">
                <Link href={`/dashboard`}>
                  <Button variant="outline">Back to dashboard</Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const inputCls = "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm transition-all hover:border-slate-400 focus-visible:border-core focus-visible:ring-2 focus-visible:ring-core/30"
  const labelCls = "mb-1.5 text-xs font-semibold text-slate-800"
  const stepList = [
    { label: "Basics", hint: "Name and contact", icon: Building2 },
    { label: "Details", hint: "Head office and currencies", icon: SlidersHorizontal },
    { label: "Review", hint: "Check and create", icon: ClipboardCheck },
  ]
  const required = (key) => (requiredFields.includes(key) ? <span className="ml-1 text-red-500">*</span> : null)
  const reviewLabels = {
    name: "Company name", type: "Company type", email: "Email", phone: "Phone", country: "Country / location",
    industry: "Industry", currencies: "Supported currencies", defaultCurrency: "Default currency",
    taxId: "Tax ID / registration", branchAddress: "Head office address", branchCity: "Head office city",
  }

  return (
    <div className="flex font-WixMade inset-0 bg-neutral-500 shadow-md absolute z-40">
      <div className="bg-armylight flex border-zinc-400 border absolute inset-2 items-start justify-center p-4 md:p-10 overflow-auto rounded-lg">
        <div className="w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-lg md:grid md:grid-cols-[17rem_1fr]">

          {/* Left rail: where you are */}
          <aside className="bg-core p-6 text-white md:p-8">
            <div className="flex items-start justify-between md:block">
              <div>
                <h1 className="text-xl font-bold leading-tight">Create a new company</h1>
                <p className="mt-1.5 text-xs text-white/75">Set up your company profile and initial settings.</p>
              </div>
              <Link href={`/dashboard`} className="md:hidden">
                <Button variant="outline" className="h-7 border-white/40 bg-transparent text-xs text-white hover:bg-white/10 hover:text-white">✕</Button>
              </Link>
            </div>

            <ol className="mt-6 flex gap-2 md:mt-10 md:flex-col md:gap-1">
              {stepList.map((item, index) => {
                const n = index + 1
                const active = step === n
                const done = step > n
                return (
                  <li key={item.label} className="flex-1 md:flex-none">
                    <button
                      type="button"
                      onClick={() => goToStep(n)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${active ? "bg-white/15" : "hover:bg-white/10"}`}
                    >
                      <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${done ? "bg-white text-core" : active ? "bg-white text-core" : "bg-white/20 text-white"}`}>
                        {done ? <Check className="size-4" /> : n}
                      </span>
                      <span className="hidden min-w-0 md:block">
                        <span className="block text-sm font-semibold">{item.label}</span>
                        <span className="block truncate text-[11px] text-white/70">{item.hint}</span>
                      </span>
                      <span className="text-xs font-semibold md:hidden">{item.label}</span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </aside>

          {/* Right: the form */}
          <section className="flex min-h-[32rem] flex-col p-6 md:p-8">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-core">Step {step} of 3</p>
                <h2 className="text-lg font-semibold text-slate-900">
                  {step === 1 ? "Basic information" : step === 2 ? "Company details" : "Review company information"}
                </h2>
              </div>
              <Link href={`/dashboard`} className="hidden md:block">
                <Button variant={'outline'} className="h-7 text-xs text-neutral-500 hover:text-black">✕</Button>
              </Link>
            </div>
            <div className="mb-6 flex gap-1">
              {[1, 2, 3].map((i) => (
                <div key={i} className={`h-1 flex-1 rounded-full transition-all ${i <= step ? 'bg-core' : 'bg-slate-200'}`} />
              ))}
            </div>

            <div className="grow">
              {/* Step 1: Basics */}
              {step === 1 && (
                <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
                  <Field className="sm:col-span-2">
                    <FieldLabel className={labelCls} htmlFor="name">
                      Company name{required("name")}
                      {checkingName && (
                        <span className="ml-2 inline-flex items-center font-normal text-slate-500">
                          <Spinner className="mr-1 size-3" /> Checking name...
                        </span>
                      )}
                      {nameExists === true && <span className="ml-2 font-normal text-red-600">Name already in use</span>}
                      {nameExists === false && <span className="ml-2 font-normal text-green-600">Name is available</span>}
                    </FieldLabel>
                    <Input
                      type="text" name="name" placeholder="e.g., Acme Corp" value={formData.name} onChange={handleChange}
                      className={cn(
                        inputCls,
                        nameExists === true && "border-red-300 bg-red-50 focus-visible:ring-red-500/30",
                        nameExists === false && "border-green-300 bg-green-50 focus-visible:ring-green-500/30"
                      )}
                    />
                  </Field>

                  <Field>
                    <FieldLabel className={labelCls} htmlFor="type">Company type{required("type")}</FieldLabel>
                    <Select value={formData.type} onValueChange={(value) => setFormData({ ...formData, type: value })}>
                      <SelectTrigger className="h-10 w-full rounded-lg border border-slate-300 bg-white text-sm hover:border-slate-400">
                        <SelectValue placeholder="Select company type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="product">Product-based</SelectItem>
                        <SelectItem value="service">Service-based</SelectItem>
                        <SelectItem value="project">Project-based</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field>
                    <FieldLabel className={labelCls} htmlFor="country">Country / location{required("country")}</FieldLabel>
                    <Input type="text" name="country" placeholder="e.g., Nigeria" value={formData.country} onChange={handleChange} className={inputCls} />
                  </Field>

                  <Field>
                    <FieldLabel className={labelCls} htmlFor="email">Company email{required("email")}</FieldLabel>
                    <Input type="email" name="email" placeholder="hello@example.com" value={formData.email} onChange={handleChange} className={inputCls} />
                  </Field>

                  <Field>
                    <FieldLabel className={labelCls} htmlFor="phone">Phone number{required("phone")}</FieldLabel>
                    <Input type="text" name="phone" placeholder="+234 800 000 0000" value={formData.phone} onChange={handleChange} className={inputCls} />
                  </Field>
                </div>
              )}

              {/* Step 2: Details */}
              {step === 2 && (
                <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel className={labelCls} htmlFor="industry">Industry{required("industry")}</FieldLabel>
                    <Input type="text" name="industry" placeholder="e.g., Retail, IT, Construction" value={formData.industry} onChange={handleChange} className={inputCls} />
                  </Field>

                  <Field>
                    <FieldLabel className={labelCls} htmlFor="taxId">Tax ID / registration number</FieldLabel>
                    <Input type="text" name="taxId" placeholder="Optional for now" value={formData.taxId} onChange={handleChange} className={inputCls} />
                  </Field>

                  <Field>
                    <FieldLabel className={labelCls} htmlFor="branchAddress">Head office address</FieldLabel>
                    <Input type="text" name="branchAddress" placeholder="Street address" value={formData.branchAddress} onChange={handleChange} className={inputCls} />
                  </Field>

                  <Field>
                    <FieldLabel className={labelCls} htmlFor="branchCity">Head office city</FieldLabel>
                    <Input type="text" name="branchCity" placeholder="City" value={formData.branchCity} onChange={handleChange} className={inputCls} />
                  </Field>

                  <Field className="sm:col-span-2">
                    <FieldLabel className={labelCls} htmlFor="currencies">
                      Supported currencies{required("currencies")}
                      <span className="ml-2 font-normal text-slate-500">{formData.currencies.length} selected</span>
                    </FieldLabel>
                    <div className="grid max-h-44 grid-cols-2 gap-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3">
                      {currencies && currencies.length > 0 ? (
                        currencies.map((curr) => (
                          <div key={curr.code} className="flex items-center gap-2 rounded-md p-1.5 transition-colors hover:bg-white">
                            <Checkbox
                              id={curr.code}
                              checked={formData.currencies.includes(curr.code)}
                              onCheckedChange={(checked) => toggleCurrency(curr.code, !!checked)}
                              className="size-4"
                            />
                            <label htmlFor={curr.code} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm">
                              <img src={curr.flag} alt={curr.code} className="h-3.5 w-5 rounded-sm" />
                              <span className="font-medium text-slate-700">{curr.code}</span>
                              <span className="truncate text-[11px] text-slate-500">{curr.name}</span>
                            </label>
                          </div>
                        ))
                      ) : (
                        <div className="col-span-full p-4 text-center text-sm text-slate-500">Loading currencies...</div>
                      )}
                    </div>
                  </Field>

                  <Field className="sm:col-span-2">
                    <FieldLabel className={labelCls} htmlFor="defaultCurrency">Default currency{required("defaultCurrency")}</FieldLabel>
                    <Select
                      value={formData.defaultCurrency}
                      onValueChange={(value) => setFormData({ ...formData, defaultCurrency: value })}
                      disabled={formData.currencies.length === 0}
                    >
                      <SelectTrigger className="h-10 w-full rounded-lg border border-slate-300 bg-white text-sm hover:border-slate-400 sm:max-w-sm">
                        <SelectValue placeholder="Select default currency" />
                      </SelectTrigger>
                      <SelectContent>
                        {currencies
                          .filter((curr) => formData.currencies.includes(curr.code))
                          .map((curr) => (
                            <SelectItem key={curr.code} value={curr.code}>
                              <span className="flex items-center gap-2">
                                <img src={curr.flag} alt={curr.code} className="h-3.5 w-5 rounded-sm" />
                                <span className="font-medium">{curr.code}</span>
                                <span className="text-xs text-slate-500">{curr.name}</span>
                              </span>
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    <p className="mt-1 text-[11px] text-slate-500">Your head office uses this currency. It must be one of the currencies selected above.</p>
                  </Field>
                </div>
              )}

              {/* Step 3: Review */}
              {step === 3 && (
                <div>
                  <dl className="grid gap-x-8 gap-y-3 rounded-lg border border-slate-200 bg-slate-50 p-5 sm:grid-cols-2">
                    {Object.entries(formData).map(([key, value]) => (
                      <div key={key} className="min-w-0">
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          {reviewLabels[key] || key}{required(key)}
                        </dt>
                        <dd className="mt-0.5 truncate text-sm font-medium text-slate-800">
                          {Array.isArray(value)
                            ? (value.length > 0 ? value.join(", ") : <span className="font-normal italic text-slate-400">None selected</span>)
                            : (value || <span className="font-normal italic text-slate-400">Not provided</span>)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <div className={`mt-4 rounded-lg border p-3 text-sm ${isFormValid ? "border-blue-200 bg-blue-50 text-core" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                    {isFormValid
                      ? "✓ All required fields are complete. Ready to create your company."
                      : "Some required fields are missing or the company name is taken. Go back and complete them."}
                  </div>
                </div>
              )}
            </div>

            {/* Navigation */}
            <div className="mt-8 flex justify-between gap-4 border-t border-slate-200 pt-5">
              <Button
                variant="outline"
                onClick={prevStep}
                disabled={step === 1}
                className="flex items-center gap-2 rounded-lg border-slate-300 px-5 text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                <ArrowLeft className="size-4" /> Back
              </Button>

              {step < 3 ? (
                <Button onClick={nextStep} className="flex items-center gap-2 rounded-lg bg-core px-6 text-white shadow-sm hover:bg-core/90">
                  Next <ArrowRight className="size-4" />
                </Button>
              ) : (
                <Button
                  onClick={handleSubmit}
                  disabled={isLoading || !isFormValid}
                  className={`flex items-center gap-2 rounded-lg px-7 text-white shadow-sm ${isFormValid && !isLoading ? "bg-green-600 hover:bg-green-700" : "cursor-not-allowed bg-slate-400"}`}
                >
                  {isLoading && <Spinner className="mr-1" spinning={isLoading} />}
                  <Check className="size-4" /> Create company
                </Button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}