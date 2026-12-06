import { getSession } from '@/lib/auth'
import { LinkBtn, PageHead } from '@/components/ui'
import { ClientList } from './client-list'

export default async function ClientsPage() {
  const { supabase } = await getSession()
  const { data: clients } = await supabase.from('clients').select('id, name, phone, tier').order('created_at', { ascending: false })
  return (
    <div>
      <PageHead title="Clients"><LinkBtn href="/clients/new">+ New client</LinkBtn></PageHead>
      <ClientList clients={clients ?? []} />
    </div>
  )
}
