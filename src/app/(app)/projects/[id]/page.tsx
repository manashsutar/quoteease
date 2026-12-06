import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { Badge, Card, Empty, LinkBtn, PageHead } from '@/components/ui'
import { formatINR } from '@/lib/pricing'
import { fmtDate, fmtDateTime } from '@/lib/format'
import { Tabs } from './tabs'
import { PaymentsPanel, StatusSelect } from './project-client'
import { actionText } from '@/lib/actions-text'

const one = <T,>(x: T | T[] | null | undefined): T | null => (Array.isArray(x) ? x[0] ?? null : x ?? null)

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, manager, profile } = await getSession()
  const { data: project } = await supabase.from('projects').select('*, clients(id, name, tier, phone)').eq('id', id).maybeSingle()
  if (!project) notFound()
  const client = one(project.clients as { id: string; name: string; tier: string; phone: string | null } | null)

  const [est, bills, mats, labour, pays, log, team] = await Promise.all([
    supabase.from('estimates').select('id, number, status, current_version, created_at, estimate_versions(version, total)').eq('project_id', id).order('created_at', { ascending: false }),
    supabase.from('bills').select('id, number, status, total, issued_at, created_at').eq('project_id', id).order('created_at', { ascending: false }),
    supabase.from('material_lists').select('id, name, created_at').eq('project_id', id).order('created_at', { ascending: false }),
    manager ? supabase.from('labour_contracts').select('id, team_name, mode, status, start_date').eq('project_id', id).order('created_at', { ascending: false }) : Promise.resolve({ data: [] as { id: string; team_name: string; mode: string; status: string; start_date: string | null }[] }),
    supabase.from('payments').select('id, amount, paid_on, mode, stage, note, received_by, receipt_no').eq('project_id', id).order('paid_on', { ascending: false }),
    supabase.from('change_log').select('id, entity, action, detail, at, profiles(full_name)').eq('project_id', id).order('at', { ascending: false }).limit(60),
    supabase.from('profiles').select('id, full_name'),
  ])

  const totalOf = (e: NonNullable<typeof est.data>[number]) => (e.estimate_versions as { version: number; total: number }[]).find((v) => v.version === e.current_version)?.total ?? 0
  const approved = est.data?.find((e) => e.status === 'approved')
  const latest = est.data?.find((e) => e.status !== 'superseded' && e.status !== 'rejected')
  const quoted = approved ? totalOf(approved) : latest ? totalOf(latest) : 0
  const billed = (bills.data ?? []).filter((b) => b.status !== 'draft').reduce((s, b) => s + b.total, 0)
  const received = (pays.data ?? []).reduce((s, p) => s + p.amount, 0)
  const contractValue = billed || quoted

  const estimatesPanel = (
    <div className="space-y-3">
      <div className="flex justify-end"><LinkBtn href={`/estimates/new?project=${id}`} small>+ New estimate</LinkBtn></div>
      {!est.data?.length ? <Empty>No estimate yet.</Empty> : (
        <Card className="divide-y divide-line">
          {est.data.map((e) => (
            <Link key={e.id} href={`/estimates/${e.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-light/60">
              <div><div className="font-medium">{e.number} <span className="text-muted font-normal">· v{e.current_version}</span></div><div className="text-xs text-muted">{fmtDate(e.created_at)}</div></div>
              <div className="flex items-center gap-3"><span className="tabular-nums">₹{formatINR(totalOf(e))}</span><Badge status={e.status} /></div>
            </Link>
          ))}
        </Card>
      )}
    </div>
  )
  const billsPanel = (
    <div className="space-y-3">
      {manager && <div className="flex justify-end"><LinkBtn href={`/bills/new?project=${id}`} small>+ New bill</LinkBtn></div>}
      {!bills.data?.length ? <Empty>No bill yet.</Empty> : (
        <Card className="divide-y divide-line">
          {bills.data.map((b) => (
            <Link key={b.id} href={`/bills/${b.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-light/60">
              <div><div className="font-medium">{b.number}</div><div className="text-xs text-muted">{b.issued_at ? 'Issued ' + fmtDate(b.issued_at) : 'Draft'}</div></div>
              <div className="flex items-center gap-3"><span className="tabular-nums">₹{formatINR(b.total)}</span><Badge status={b.status} /></div>
            </Link>
          ))}
        </Card>
      )}
    </div>
  )
  const matsPanel = (
    <div className="space-y-3">
      <div className="flex justify-end"><LinkBtn href={`/materials/new?project=${id}`} small>+ New material list</LinkBtn></div>
      {!mats.data?.length ? <Empty>No material list yet. Create one from an estimate.</Empty> : (
        <Card className="divide-y divide-line">
          {mats.data.map((m) => (
            <Link key={m.id} href={`/materials/${m.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-light/60">
              <span className="font-medium">{m.name}</span><span className="text-xs text-muted">{fmtDate(m.created_at)}</span>
            </Link>
          ))}
        </Card>
      )}
    </div>
  )
  const labourPanel = (
    <div className="space-y-3">
      <div className="flex justify-end"><LinkBtn href={`/labour/new?project=${id}`} small>+ New labour contract</LinkBtn></div>
      {!labour.data?.length ? <Empty>No labour contract yet.</Empty> : (
        <Card className="divide-y divide-line">
          {labour.data.map((c) => (
            <Link key={c.id} href={`/labour/${c.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-light/60">
              <div><div className="font-medium">{c.team_name}</div><div className="text-xs text-muted">{c.mode === 'shift' ? 'Shift payment' : 'Contract'}{c.start_date ? ' · from ' + fmtDate(c.start_date) : ''}</div></div>
              <Badge text={c.status} />
            </Link>
          ))}
        </Card>
      )}
    </div>
  )
  const names = new Map((team.data ?? []).map((t) => [t.id, t.full_name]))
  const paymentsPanel = (
    <PaymentsPanel projectId={id} manager={manager} receivers={(team.data ?? []).map((t) => ({ id: t.id, name: t.full_name }))} meId={profile.id}
      payments={(pays.data ?? []).map((p) => ({ ...p, receiver: p.received_by ? names.get(p.received_by) ?? '' : '' }))}
      latestBill={bills.data?.find((b) => b.status !== 'draft')?.id ?? null} />
  )
  const historyPanel = !log.data?.length ? <Empty>Nothing recorded yet.</Empty> : (
    <Card className="divide-y divide-line">
      {log.data.map((l) => (
        <div key={l.id} className="px-4 py-2.5 text-sm">
          <div>{actionText(l.entity, l.action, l.detail as Record<string, unknown> | null)}</div>
          <div className="text-xs text-muted">{one(l.profiles as unknown as { full_name: string } | { full_name: string }[] | null)?.full_name ?? 'Client / system'} · {fmtDateTime(l.at)}</div>
        </div>
      ))}
    </Card>
  )

  return (
    <div className="space-y-5">
      <PageHead title={project.name} sub={<><Link className="underline" href={`/clients/${client?.id}`}>{client?.name}</Link>{project.site_address ? ` · ${project.site_address}` : ''}</>}>
        <StatusSelect projectId={id} status={project.status} />
      </PageHead>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Money label={approved ? 'Approved estimate' : 'Latest estimate'} value={quoted} />
        <Money label="Billed" value={billed} />
        <Money label="Received" value={received} />
        <Money label="Balance due" value={Math.max(0, contractValue - received)} strong />
      </div>
      <Tabs tabs={[
        { key: 'est', label: 'Estimates', count: est.data?.length, node: estimatesPanel },
        { key: 'bill', label: 'Bills', count: bills.data?.length, node: billsPanel },
        { key: 'mat', label: 'Materials', count: mats.data?.length, node: matsPanel },
        ...(manager ? [{ key: 'lab', label: 'Labour', count: labour.data?.length, node: labourPanel }] : []),
        { key: 'pay', label: 'Payments', count: pays.data?.length, node: paymentsPanel },
        { key: 'log', label: 'History', node: historyPanel },
      ]} />
    </div>
  )
}

function Money({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <Card className={`p-3 ${strong ? 'bg-light' : ''}`}>
      <div className="text-xl font-semibold text-dark tabular-nums">₹{formatINR(value)}</div>
      <div className="text-xs text-muted">{label}</div>
    </Card>
  )
}
