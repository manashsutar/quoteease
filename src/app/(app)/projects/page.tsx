import { getSession } from '@/lib/auth'
import { PageHead } from '@/components/ui'
import { ProjectList } from './project-list'

export default async function ProjectsPage() {
  const { supabase } = await getSession()
  const { data } = await supabase.from('projects').select('id, name, status, site_address, created_at, clients(name)').order('created_at', { ascending: false })
  const rows = (data ?? []).map((p) => ({ id: p.id, name: p.name, status: p.status, site: p.site_address, client: ((Array.isArray(p.clients) ? p.clients[0] : p.clients) as { name: string } | null)?.name ?? '' }))
  return (
    <div>
      <PageHead title="Projects" />
      <ProjectList rows={rows} />
    </div>
  )
}
