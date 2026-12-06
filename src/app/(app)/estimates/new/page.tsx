import { notFound } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { loadRefs } from '@/lib/estimate-refs'
import { EstimateEditor } from '../editor'

export default async function NewEstimate({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { project: projectId } = await searchParams
  const { supabase, manager } = await getSession()
  if (!projectId) notFound()
  const { data: project } = await supabase.from('projects').select('id, name, site_address, clients(name, tier, phone, address)').eq('id', projectId).maybeSingle()
  if (!project) notFound()
  const refs = await loadRefs(supabase)
  const c = (Array.isArray(project.clients) ? project.clients[0] : project.clients) as { name: string; tier: string; phone: string | null; address: string | null }
  return (
    <EstimateEditor
      refs={refs} manager={manager}
      project={{ id: project.id, name: project.name, site: project.site_address ?? c.address ?? '' }}
      client={{ name: c.name, tier: c.tier, phone: c.phone }}
      estimate={null}
    />
  )
}
