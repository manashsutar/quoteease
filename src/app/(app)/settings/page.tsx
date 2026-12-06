import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { Card, PageHead } from '@/components/ui'
import { CompanyForm, PaymentForm, TeamList } from './settings-forms'
import type { Company, PayTo, Role } from '@/lib/types'

export default async function SettingsPage() {
  const { supabase, manager, owner, profile } = await getSession()
  if (!manager) redirect('/')
  const [{ data: company }, { data: pay }, { data: team }, { data: templates }] = await Promise.all([
    supabase.from('company_settings').select('*').eq('id', 1).single(),
    supabase.from('payment_details').select('*').eq('id', 1).single(),
    supabase.from('profiles').select('id, full_name, role').order('created_at'),
    supabase.from('terms_templates').select('id, name').order('sort'),
  ])
  return (
    <div className="space-y-6">
      <PageHead title="Settings" sub="Company details, payment details and team" />
      <CompanyForm company={company as Company} />
      <PaymentForm pay={(pay ?? {}) as PayTo} canEdit={owner} />
      <TeamList team={(team ?? []) as { id: string; full_name: string; role: Role }[]} meId={profile.id} canEdit={owner} />
      <Card className="p-4">
        <h2 className="font-semibold text-dark">Terms templates</h2>
        <ul className="list-disc ml-5 mt-2 text-sm">{templates?.map((t) => <li key={t.id}>{t.name}</li>)}</ul>
        <p className="text-xs text-muted mt-2">You can edit the terms inside each estimate. Editing the templates themselves is not built yet.</p>
      </Card>
    </div>
  )
}
