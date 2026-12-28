// src/app/dashboard/layout.js   (was app/users/[u]/layout.js)
import { redirect } from 'next/navigation'
import PageLayoutProvider from './pageLayoutProvider'
import { createSupabaseServerClient } from '@/config/supabaseServer'

// The invitation setup page decides "already signed up" with the check_profile_completed RPC (username and handle both
// filled in), while this layout used the users.profile_completed column. When the two disagreed the person bounced
// between login, dashboard and setup. Both places now use the same check.
async function profileIsComplete(supabase, user) {
  const { data, error } = await supabase.rpc('check_profile_completed', { p_user_id: user.id })
  if (error) {
    console.error('PageLayout: check_profile_completed failed', error)
    return null
  }
  return data === true
}

const PageLayout = async ({ children }) => {
  const supabase = await createSupabaseServerClient()

  // Server-side session check. proxy.js already redirects signed-out visitors, so this is
  // a second line of defence.
  const { data: { user }, error: authError } = await supabase.auth.getUser()

  if (!user || authError) {
    redirect('/accounts/login')
  }

  // The signed-in user's own row (RLS returns only that row)
  const { data: row, error: profileError } = await supabase
    .from('users')
    .select('*')
    .eq('id', user.id)
    .maybeSingle()

  if (profileError) console.error('PageLayout: profile fetch failed', profileError)

  // An invited person who has not finished setting up goes back to the setup page,
  // but only if the setup page itself agrees the profile is not complete. If the column is stale
  // (false while the check says complete) the person is let in and the column is corrected.
  const metadata = user.user_metadata ?? {}
  if (row && row.profile_completed === false && metadata.company_id) {
    const complete = await profileIsComplete(supabase, user)
    if (complete === true) {
      const { error: healError } = await supabase.from('users').update({ profile_completed: true }).eq('id', user.id)
      if (healError) console.error('PageLayout: could not correct profile_completed', healError)
    } else {
      redirect(`/invitations/setup?email=${encodeURIComponent(user.email ?? '')}`)
    }
  }

  // The username is no longer in the URL, so the "does the route match the handle"
  // redirect is gone. A missing row no longer sends the person to the login page either:
  // the login page forwards signed-in users straight back here, which would loop forever.
  const profile = row ?? { id: user.id, email: user.email ?? '', username: null }

  // --- Single source of truth for companies: owned + staff, fetched once, here. ---

  // Companies the user owns
  const { data: owned, error: ownedError } = await supabase
    .from('companies')
    .select('id, name, slug, logo, created_at')
    .eq('owner', user.id)

  if (ownedError) console.error('PageLayout: owned companies fetch failed', ownedError)

  // Companies where the user is staff (role/access_level carried through for the sidebar badge)
  const { data: staffRows, error: staffError } = await supabase
    .from('staff')
    .select('company, status, role, access_level')
    .eq('user', user.id)

  if (staffError) console.error('PageLayout: staff rows fetch failed', staffError)

  const activeStaffRows = (staffRows || []).filter(r => r.status !== 'suspended')
  const staffCompanyIds = activeStaffRows.map(r => r.company)

  let staffCompanies = []
  if (staffCompanyIds.length > 0) {
    const { data: staffCompaniesData, error: staffCompaniesError } = await supabase
      .from('companies')
      .select('id, name, slug, logo, created_at')
      .in('id', staffCompanyIds)

    if (staffCompaniesError) {
      console.error('PageLayout: staff companies fetch failed', staffCompaniesError)
    } else {
      const rowByCompanyId = Object.fromEntries(
        activeStaffRows.map(r => [r.company, r])
      )
      staffCompanies = (staffCompaniesData || []).map(c => ({
        ...c,
        badge: 'staff',
        role: rowByCompanyId[c.id]?.role ?? null,
        accessLevel: rowByCompanyId[c.id]?.access_level ?? null,
      }))
    }
  }

  const ownedCompanies = (owned || []).map(c => ({ ...c, badge: 'owner' }))

  const data = {
    profile,
    companies: [...ownedCompanies, ...staffCompanies],
  }

  return (
    <PageLayoutProvider data={data}>
      {children}
    </PageLayoutProvider>
  )
}

export default PageLayout