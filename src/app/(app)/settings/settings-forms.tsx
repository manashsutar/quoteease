'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { btnCls, Card, Field, inputCls } from '@/components/ui'
import { toast } from '@/components/toast'
import type { Company, PayTo, Role } from '@/lib/types'

export function CompanyForm({ company }: { company: Company }) {
  const sb = createClient()
  const router = useRouter()
  const [v, setV] = useState({
    company_name: company.company_name, tagline: company.tagline, phones: company.phones, website: company.website,
    email: company.email ?? '', address: company.address ?? '', estimate_prefix: company.estimate_prefix, bill_prefix: company.bill_prefix,
    default_validity_days: String(company.default_validity_days), default_completion_days: String(company.default_completion_days),
  })
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value })
  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const { error } = await sb.from('company_settings').update({
      ...v, email: v.email || null, address: v.address || null,
      default_validity_days: parseInt(v.default_validity_days) || 30, default_completion_days: parseInt(v.default_completion_days) || 45,
      updated_at: new Date().toISOString(),
    }).eq('id', 1)
    setBusy(false)
    if (error) return toast('Could not save.', 'error')
    toast('Saved'); router.refresh()
  }
  return (
    <Card className="p-4">
      <h2 className="font-semibold text-dark mb-3">Company</h2>
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        <Field label="Company name"><input className={inputCls} value={v.company_name} onChange={set('company_name')} required /></Field>
        <Field label="Tagline"><input className={inputCls} value={v.tagline} onChange={set('tagline')} /></Field>
        <Field label="Phone numbers"><input className={inputCls} value={v.phones} onChange={set('phones')} /></Field>
        <Field label="Website"><input className={inputCls} value={v.website} onChange={set('website')} /></Field>
        <Field label="Email"><input type="email" className={inputCls} value={v.email} onChange={set('email')} /></Field>
        <Field label="Address"><input className={inputCls} value={v.address} onChange={set('address')} /></Field>
        <Field label="Estimate number prefix"><input className={inputCls} value={v.estimate_prefix} onChange={set('estimate_prefix')} /></Field>
        <Field label="Bill number prefix"><input className={inputCls} value={v.bill_prefix} onChange={set('bill_prefix')} /></Field>
        <Field label="Default quote validity (days)"><input inputMode="numeric" className={inputCls} value={v.default_validity_days} onChange={set('default_validity_days')} /></Field>
        <Field label="Default completion time (days)"><input inputMode="numeric" className={inputCls} value={v.default_completion_days} onChange={set('default_completion_days')} /></Field>
        <div><button disabled={busy} className={btnCls()}>{busy ? 'Saving…' : 'Save company details'}</button></div>
      </form>
    </Card>
  )
}

export function PaymentForm({ pay, canEdit }: { pay: PayTo; canEdit: boolean }) {
  const sb = createClient()
  const router = useRouter()
  const [v, setV] = useState({ account_name: pay.account_name ?? '', bank_name: pay.bank_name ?? '', account_no: pay.account_no ?? '', ifsc: pay.ifsc ?? '', upi_id: pay.upi_id ?? '' })
  const [qr, setQr] = useState<string | null>(pay.qr_image ?? null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value })
  function pickQr(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    if (!/^image\/(png|jpeg)$/.test(f.type)) return toast('Use a PNG or JPG picture.', 'error')
    if (f.size > 300_000) return toast('Picture is too big. Use one under 300 KB.', 'error')
    const r = new FileReader()
    r.onload = () => setQr(String(r.result))
    r.readAsDataURL(f)
  }
  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const { error } = await sb.from('payment_details').update({ ...v, qr_image: qr, updated_at: new Date().toISOString() }).eq('id', 1)
    setBusy(false)
    if (error) return toast('Could not save. Only the owner can change payment details.', 'error')
    toast('Saved'); router.refresh()
  }
  return (
    <Card className="p-4">
      <h2 className="font-semibold text-dark">Payment details (shown on final bills)</h2>
      <p className="text-xs text-muted mb-3">{canEdit ? 'Only you (the owner) can change these. Your father can see them. Your salesperson cannot.' : 'Only the owner can change these.'}</p>
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        <fieldset disabled={!canEdit} className="contents">
          <Field label="Account holder name"><input className={inputCls} value={v.account_name} onChange={set('account_name')} /></Field>
          <Field label="Bank name"><input className={inputCls} value={v.bank_name} onChange={set('bank_name')} /></Field>
          <Field label="Account number"><input inputMode="numeric" className={inputCls} value={v.account_no} onChange={set('account_no')} /></Field>
          <Field label="IFSC code"><input className={inputCls} value={v.ifsc} onChange={set('ifsc')} /></Field>
          <Field label="UPI ID"><input className={inputCls} value={v.upi_id} onChange={set('upi_id')} /></Field>
          <Field label="Payment QR picture (PNG or JPG, under 300 KB)"><input type="file" accept="image/png,image/jpeg" onChange={pickQr} className="mt-1 block text-sm" /></Field>
          {qr && (
            <div className="sm:col-span-2 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="Payment QR" className="h-32 w-32 object-contain border border-line rounded-lg bg-white" />
              {canEdit && <button type="button" className={btnCls('ghost', true)} onClick={() => setQr(null)}>Remove picture</button>}
            </div>
          )}
          {canEdit && <div><button disabled={busy} className={btnCls()}>{busy ? 'Saving…' : 'Save payment details'}</button></div>}
        </fieldset>
      </form>
    </Card>
  )
}

export function TeamList({ team, meId, canEdit }: { team: { id: string; full_name: string; role: Role }[]; meId: string; canEdit: boolean }) {
  const sb = createClient()
  const router = useRouter()
  async function setRole(id: string, role: Role) {
    const { error } = await sb.from('profiles').update({ role }).eq('id', id)
    if (error) return toast('Could not change the role.', 'error')
    toast('Role changed'); router.refresh()
  }
  return (
    <Card className="p-4">
      <h2 className="font-semibold text-dark">Team</h2>
      <div className="divide-y divide-line mt-2">
        {team.map((m) => (
          <div key={m.id} className="flex items-center justify-between py-2">
            <span>{m.full_name}{m.id === meId ? ' (you)' : ''}</span>
            {canEdit && m.id !== meId ? (
              <select className={`${inputCls} !mt-0 !py-1.5 w-auto text-sm`} value={m.role} onChange={(e) => setRole(m.id, e.target.value as Role)} aria-label={`Role for ${m.full_name}`}>
                <option value="owner">Owner</option><option value="father">Father</option><option value="sales">Sales</option>
              </select>
            ) : <span className="text-sm text-muted capitalize">{m.role}</span>}
          </div>
        ))}
      </div>
      <p className="text-xs text-muted mt-3">To add a person: Supabase → Authentication → Users → Add user → Create new user (tick Auto Confirm). They appear here as Sales; change the role above.</p>
    </Card>
  )
}
