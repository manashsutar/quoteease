import { notFound } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { loadRefs } from '@/lib/estimate-refs'
import type { EstimateData } from '@/lib/types'
import { EstimateEditor } from '../editor'

export default async function EstimatePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string }> }) {
  const { id } = await params
  const { v } = await searchParams
  const { supabase, manager } = await getSession()
  const { data: est } = await supabase.from('estimates').select('id, number, status, current_version, project_id, created_at, projects(id, name, site_address, clients(name, tier, phone, address))').eq('id', id).maybeSingle()
  if (!est) notFound()
  const { data: versions } = await supabase.from('estimate_versions').select('version, total, note, created_at, data').eq('estimate_id', id).order('version', { ascending: false })
  if (!versions?.length) notFound()
  const wanted = Number(v) || est.current_version
  const base = versions.find((x) => x.version === wanted) ?? versions[0]
  const refs = await loadRefs(supabase)
  const p = (Array.isArray(est.projects) ? est.projects[0] : est.projects) as { id: string; name: string; site_address: string | null; clients: unknown }
  const c = (Array.isArray(p.clients) ? p.clients[0] : p.clients) as { name: string; tier: string; phone: string | null; address: string | null }
  return (
    <EstimateEditor
      key={`${id}-${base.version}`}
      refs={refs} manager={manager}
      project={{ id: p.id, name: p.name, site: p.site_address ?? c.address ?? '' }}
      client={{ name: c.name, tier: c.tier, phone: c.phone }}
      estimate={{
        id: est.id, number: est.number, status: est.status, currentVersion: est.current_version, createdAt: est.created_at,
        data: base.data as EstimateData, shownVersion: base.version,
        versions: versions.map((x) => ({ version: x.version, total: x.total, note: x.note, createdAt: x.created_at })),
      }}
    />
  )
}
