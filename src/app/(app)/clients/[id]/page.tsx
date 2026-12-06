import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { Badge, Card, Empty, PageHead } from '@/components/ui'
import { tierLabel } from '@/lib/constants'
import { ClientEditor, NewProject } from './client-forms'

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase } = await getSession()
  const { data: client } = await supabase.from('clients').select('*').eq('id', id).maybeSingle()
  if (!client) notFound()
  const { data: projects } = await supabase.from('projects').select('id, name, status, site_address').eq('client_id', id).order('created_at', { ascending: false })
  return (
    <div className="space-y-6">
      <PageHead title={client.name} sub={<>{tierLabel(client.tier)} client{client.phone ? ` · ${client.phone}` : ''}</>} />
      <section>
        <h2 className="font-semibold text-dark mb-2">Projects</h2>
        {!projects?.length ? <Empty>No projects yet. Add the first one below.</Empty> : (
          <Card className="divide-y divide-line">
            {projects.map((p) => (
              <Link key={p.id} href={`/projects/${p.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-light/60">
                <div><div className="font-medium">{p.name}</div><div className="text-xs text-muted">{p.site_address}</div></div>
                <Badge status={p.status} />
              </Link>
            ))}
          </Card>
        )}
        <NewProject clientId={client.id} defaultAddress={client.address ?? ''} />
      </section>
      <section>
        <h2 className="font-semibold text-dark mb-2">Details</h2>
        <ClientEditor client={client} />
      </section>
    </div>
  )
}
