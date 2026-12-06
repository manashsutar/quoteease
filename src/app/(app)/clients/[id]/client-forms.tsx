'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { TIERS } from '@/lib/constants'
import { btnCls, Card, Field, inputCls } from '@/components/ui'
import { toast } from '@/components/toast'
import { logChange } from '@/lib/log'

type C = { id: string; name: string; phone: string | null; email: string | null; address: string | null; tier: string; notes: string | null }

export function ClientEditor({ client }: { client: C }) {
  const sb = createClient()
  const router = useRouter()
  const [v, setV] = useState({ name: client.name, phone: client.phone ?? '', email: client.email ?? '', address: client.address ?? '', tier: client.tier, notes: client.notes ?? '' })
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value })
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (v.name.trim().length < 2) return toast('Enter the client name.', 'error')
    setBusy(true)
    const { error } = await sb.from('clients').update({ name: v.name.trim(), phone: v.phone || null, email: v.email || null, address: v.address || null, tier: v.tier, notes: v.notes || null }).eq('id', client.id)
    setBusy(false)
    if (error) return toast('Could not save. Try again.', 'error')
    if (v.tier !== client.tier) await logChange(sb, { entity: 'client', entity_id: client.id, action: 'tier_changed', detail: { from: client.tier, to: v.tier } })
    toast('Saved'); router.refresh()
  }
  return (
    <Card className="p-4">
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><input value={v.name} onChange={set('name')} className={inputCls} required /></Field>
        <Field label="Phone"><input value={v.phone} onChange={set('phone')} type="tel" inputMode="tel" className={inputCls} /></Field>
        <Field label="Email"><input value={v.email} onChange={set('email')} type="email" className={inputCls} /></Field>
        <Field label="Client type"><select value={v.tier} onChange={set('tier')} className={inputCls}>{TIERS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></Field>
        <div className="sm:col-span-2"><Field label="Address"><textarea value={v.address} onChange={set('address')} rows={2} className={inputCls} /></Field></div>
        <div className="sm:col-span-2"><Field label="Notes"><textarea value={v.notes} onChange={set('notes')} rows={2} className={inputCls} /></Field></div>
        <div><button disabled={busy} className={btnCls()}>{busy ? 'Saving…' : 'Save changes'}</button></div>
      </form>
    </Card>
  )
}

export function NewProject({ clientId, defaultAddress }: { clientId: string; defaultAddress: string }) {
  const sb = createClient()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [addr, setAddr] = useState(defaultAddress)
  const [busy, setBusy] = useState(false)
  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (name.trim().length < 2) return toast('Give the project a name, e.g. "Flat 101".', 'error')
    setBusy(true)
    const { data: { user } } = await sb.auth.getUser()
    const { data, error } = await sb.from('projects').insert({ client_id: clientId, name: name.trim(), site_address: addr || null, created_by: user?.id }).select('id').single()
    setBusy(false)
    if (error || !data) return toast('Could not create the project.', 'error')
    await logChange(sb, { entity: 'project', entity_id: data.id, project_id: data.id, action: 'created', detail: { name: name.trim() } })
    router.push(`/projects/${data.id}`)
  }
  if (!open) return <button onClick={() => setOpen(true)} className={btnCls('soft', true) + ' mt-3'}>+ New project</button>
  return (
    <form onSubmit={create} className="mt-3 bg-white border border-line rounded-xl p-4 grid gap-3 sm:grid-cols-2 rise">
      <Field label="Project name"><input value={name} onChange={(e) => setName(e.target.value)} autoFocus className={inputCls} placeholder="Flat 101, Brigade Komarla" /></Field>
      <Field label="Site address"><input value={addr} onChange={(e) => setAddr(e.target.value)} className={inputCls} /></Field>
      <div className="flex gap-2"><button disabled={busy} className={btnCls()}>{busy ? 'Creating…' : 'Create project'}</button><button type="button" onClick={() => setOpen(false)} className={btnCls('ghost')}>Cancel</button></div>
    </form>
  )
}
