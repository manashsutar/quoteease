import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { signOut } from '../login/actions'
import { BottomNav, TopNav } from '@/components/nav'
import { Shortcuts } from '@/components/shortcuts'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: profile, error: profileError } = await supabase.from('profiles').select('full_name, role').eq('id', user.id).single()
  if (!profile) {
    return (
      <main className="p-6 max-w-md mx-auto">
        <h1 className="text-xl font-semibold text-dark">No access yet</h1>
        <p className="text-muted mt-2">Your login works, but you have not been added as a QuoteEase user. Ask the owner.</p>
        {profileError && <p className="mt-3 text-xs text-muted break-all">Technical detail: {profileError.message} (code {profileError.code ?? 'none'}) · user {user.id}</p>}
        <form action={signOut}><button className="mt-4 underline text-dark">Sign out</button></form>
      </main>
    )
  }
  const manager = profile.role !== 'sales'
  const nav = [
    { href: '/', label: 'Home' },
    { href: '/clients', label: 'Clients' },
    { href: '/projects', label: 'Projects' },
    { href: '/rates', label: 'Rates' },
    ...(manager ? [{ href: '/settings', label: 'Settings' }] : []),
  ]
  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <header className="sticky top-0 z-10 bg-dark text-white print:hidden">
        <div className="mx-auto max-w-5xl flex items-center gap-6 px-4 h-14">
          <Link href="/" className="font-semibold tracking-tight text-lg">QuoteEase</Link>
          <TopNav items={nav} />
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="hidden sm:inline text-white/80">{profile.full_name} · {profile.role}</span>
            <form action={signOut}><button className="rounded-md px-2.5 py-1 bg-white/10 hover:bg-white/20">Sign out</button></form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-5">{children}</main>
      <BottomNav items={nav} />
      <Shortcuts />
    </div>
  )
}
