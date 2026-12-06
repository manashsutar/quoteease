import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { formatINR } from '@/lib/pricing'
import { fmtDate } from '@/lib/format'
import { Badge, Card, LinkBtn } from '@/components/ui'
import { Stagger, StaggerItem } from '@/components/motion'

export default async function Home() {
  const { supabase, profile } = await getSession()
  const [clients, projects, sent, bills, pays, recent] = await Promise.all([
    supabase.from('clients').select('*', { count: 'exact', head: true }),
    supabase.from('projects').select('*', { count: 'exact', head: true }).neq('status', 'closed'),
    supabase.from('estimates').select('id, number, sent_at, valid_until, projects(name, clients(name))').eq('status', 'sent').order('sent_at', { ascending: false }).limit(8),
    supabase.from('bills').select('project_id, total').eq('status', 'issued'),
    supabase.from('payments').select('project_id, amount'),
    supabase.from('projects').select('id, name, status, clients(name)').order('created_at', { ascending: false }).limit(6),
  ])
  const billed = new Map<string, number>()
  bills.data?.forEach((b) => billed.set(b.project_id, (billed.get(b.project_id) ?? 0) + b.total))
  const paid = new Map<string, number>()
  pays.data?.forEach((p) => paid.set(p.project_id, (paid.get(p.project_id) ?? 0) + p.amount))
  let due = 0
  billed.forEach((t, pid) => { due += Math.max(0, t - (paid.get(pid) ?? 0)) })
  const one = <T,>(x: T | T[] | null): T | null => (Array.isArray(x) ? x[0] ?? null : x)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-dark">Hello, {profile.full_name.split(' ')[0]}</h1>
          <p className="text-sm text-muted">Here is where things stand.</p>
        </div>
        <LinkBtn href="/estimates/new">+ New estimate</LinkBtn>
      </div>
      <Stagger className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StaggerItem><Stat label="Clients" value={String(clients.count ?? 0)} /></StaggerItem>
        <StaggerItem><Stat label="Open projects" value={String(projects.count ?? 0)} /></StaggerItem>
        <StaggerItem><Stat label="Awaiting approval" value={String(sent.data?.length ?? 0)} /></StaggerItem>
        <StaggerItem><Stat label="Balance due on bills" value={'₹' + formatINR(due)} /></StaggerItem>
      </Stagger>

      <section>
        <h2 className="font-semibold text-dark mb-2">Waiting for client approval</h2>
        {!sent.data?.length ? (
          <Card className="p-4 text-sm text-muted">Nothing is waiting. Sent estimates appear here until the client approves.</Card>
        ) : (
          <Card className="divide-y divide-line">
            {sent.data.map((e) => {
              const p = one(e.projects as never) as { name: string; clients: { name: string } | { name: string }[] } | null
              const c = p ? one(p.clients as never) as { name: string } | null : null
              return (
                <Link key={e.id} href={`/estimates/${e.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-light/60">
                  <div>
                    <div className="font-medium">{c?.name ?? 'Client'} <span className="text-muted font-normal">· {p?.name}</span></div>
                    <div className="text-xs text-muted">{e.number} · sent {fmtDate(e.sent_at)}{e.valid_until ? ` · valid till ${fmtDate(e.valid_until)}` : ''}</div>
                  </div>
                  <Badge status="sent" />
                </Link>
              )
            })}
          </Card>
        )}
      </section>

      <section>
        <h2 className="font-semibold text-dark mb-2">Recent projects</h2>
        {!recent.data?.length ? (
          <Card className="p-4 text-sm text-muted">No projects yet. Add a client, then a project.</Card>
        ) : (
          <Card className="divide-y divide-line">
            {recent.data.map((p) => {
              const c = one(p.clients as never) as { name: string } | null
              return (
                <Link key={p.id} href={`/projects/${p.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-light/60">
                  <div><div className="font-medium">{p.name}</div><div className="text-xs text-muted">{c?.name}</div></div>
                  <Badge status={p.status} />
                </Link>
              )
            })}
          </Card>
        )}
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-4">
      <div className="text-2xl font-semibold text-dark tabular-nums">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </Card>
  )
}
