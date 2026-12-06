'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { STATUS_LABEL } from '@/lib/types'
import { btnCls, Card, Field, inputCls } from '@/components/ui'
import { toast } from '@/components/toast'
import { logChange } from '@/lib/log'
import { formatINR } from '@/lib/pricing'
import { fmtDate } from '@/lib/format'
import { todayISO } from '@/lib/format'
import { ReceiptButton } from './receipt-button'

const STATUSES = ['enquiry', 'estimate_sent', 'approved', 'in_progress', 'handover', 'closed']

export function StatusSelect({ projectId, status }: { projectId: string; status: string }) {
  const sb = createClient()
  const router = useRouter()
  const [v, setV] = useState(status)
  async function change(next: string) {
    const prev = v
    setV(next)
    const { error } = await sb.from('projects').update({ status: next }).eq('id', projectId)
    if (error) { setV(prev); return toast('Could not change the status.', 'error') }
    await logChange(sb, { entity: 'project', entity_id: projectId, project_id: projectId, action: 'status', detail: { from: STATUS_LABEL[prev], to: STATUS_LABEL[next] } })
    toast('Status updated'); router.refresh()
  }
  return (
    <label className="text-sm">
      <span className="sr-only">Project status</span>
      <select value={v} onChange={(e) => change(e.target.value)} className="rounded-lg border border-line bg-white px-3 py-2 text-sm">
        {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
      </select>
    </label>
  )
}

type Pay = { id: string; amount: number; paid_on: string; mode: string; stage: string | null; note: string | null; receipt_no: string | null; receiver: string }

export function PaymentsPanel({ projectId, manager, receivers, meId, payments, latestBill }: {
  projectId: string; manager: boolean; receivers: { id: string; name: string }[]; meId: string; payments: Pay[]; latestBill: string | null
}) {
  const sb = createClient()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [f, setF] = useState({ amount: '', paid_on: todayISO(), mode: 'upi', stage: '', received_by: meId, note: '' })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  const total = payments.reduce((s, p) => s + p.amount, 0)

  async function add(e: React.FormEvent) {
    e.preventDefault()
    const amount = Math.round(Number(f.amount))
    if (!(amount > 0)) return toast('Enter the amount received.', 'error')
    setBusy(true)
    const day = f.paid_on.replace(/-/g, '')
    const { count } = await sb.from('payments').select('*', { count: 'exact', head: true }).like('receipt_no', `RC/${day}-%`)
    const receipt_no = `RC/${day}-${String((count ?? 0) + 1).padStart(2, '0')}`
    const { data: { user } } = await sb.auth.getUser()
    const { error } = await sb.from('payments').insert({
      project_id: projectId, bill_id: latestBill, amount, paid_on: f.paid_on, mode: f.mode, stage: f.stage || null,
      received_by: f.received_by || null, note: f.note || null, receipt_no, created_by: user?.id,
    })
    setBusy(false)
    if (error) return toast('Could not save the payment.', 'error')
    await logChange(sb, { entity: 'payment', project_id: projectId, action: 'added', detail: { amount, mode: f.mode, stage: f.stage } })
    setF({ ...f, amount: '', stage: '', note: '' }); setOpen(false); toast('Payment recorded'); router.refresh()
  }
  async function remove(p: Pay) {
    if (!confirm(`Remove the payment of ₹${formatINR(p.amount)}? This is recorded in the history.`)) return
    const { error } = await sb.from('payments').delete().eq('id', p.id)
    if (error) return toast('Could not remove it.', 'error')
    await logChange(sb, { entity: 'payment', project_id: projectId, action: 'deleted', detail: { amount: p.amount } })
    toast('Removed'); router.refresh()
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">Total received: <b className="text-dark tabular-nums">₹{formatINR(total)}</b></p>
        {manager && !open && <button className={btnCls('primary', true)} onClick={() => setOpen(true)}>+ Record payment</button>}
      </div>
      {open && (
        <form onSubmit={add} className="bg-white border border-line rounded-xl p-4 grid gap-3 sm:grid-cols-3 rise">
          <Field label="Amount (₹)"><input value={f.amount} onChange={set('amount')} inputMode="numeric" autoFocus className={inputCls} /></Field>
          <Field label="Date"><input type="date" value={f.paid_on} onChange={set('paid_on')} className={inputCls} /></Field>
          <Field label="Mode"><select value={f.mode} onChange={set('mode')} className={inputCls}>{['upi', 'cash', 'bank', 'cheque', 'other'].map((m) => <option key={m} value={m}>{m.toUpperCase()}</option>)}</select></Field>
          <Field label="For (stage)"><input list="stages" value={f.stage} onChange={set('stage')} className={inputCls} placeholder="Advance, Mid-work, Handover…" /><datalist id="stages"><option>Advance</option><option>Mid-work</option><option>Handover</option><option>Final</option></datalist></Field>
          <Field label="Received by"><select value={f.received_by} onChange={set('received_by')} className={inputCls}>{receivers.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
          <Field label="Note"><input value={f.note} onChange={set('note')} className={inputCls} /></Field>
          <div className="sm:col-span-3 flex gap-2"><button disabled={busy} className={btnCls()}>{busy ? 'Saving…' : 'Save payment'}</button><button type="button" className={btnCls('ghost')} onClick={() => setOpen(false)}>Cancel</button></div>
        </form>
      )}
      {!payments.length ? <p className="text-muted bg-white border border-line rounded-xl p-6 text-center">No payments recorded yet.</p> : (
        <Card className="divide-y divide-line">
          {payments.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <div className="font-medium tabular-nums">₹{formatINR(p.amount)} <span className="text-muted font-normal text-sm">· {p.mode.toUpperCase()}{p.stage ? ' · ' + p.stage : ''}</span></div>
                <div className="text-xs text-muted truncate">{fmtDate(p.paid_on)}{p.receiver ? ' · received by ' + p.receiver : ''}{p.receipt_no ? ' · ' + p.receipt_no : ''}{p.note ? ' · ' + p.note : ''}</div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <ReceiptButton projectId={projectId} payment={p} />
                {manager && <button onClick={() => remove(p)} className="text-xs text-danger px-2 py-1 rounded hover:bg-danger/5">Remove</button>}
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}
