'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { btnCls, Card, Field, inputCls, Badge } from '@/components/ui'
import { toast } from '@/components/toast'
import { CountUp } from '@/components/motion'
import { logChange } from '@/lib/log'
import { fmtDate, fmtDateTime, todayISO, addDaysISO } from '@/lib/format'
import { ITEM_TYPES, tierLabel } from '@/lib/constants'
import { amountInWords, formatINR, paymentSchedule, priceSections, scheduleIsValid, sqftFromInches, type Discount, type EstimateLine, type LineKind, type SectionInput } from '@/lib/pricing'
import { fillTerms, type Refs } from '@/lib/estimate-refs'
import { uid, type EstimateData, type Tier } from '@/lib/types'

interface Existing {
  id: string
  number: string
  status: string
  currentVersion: number
  createdAt: string
  data: EstimateData
  shownVersion: number
  versions: { version: number; total: number; note: string | null; createdAt: string }[]
}
interface Props {
  refs: Refs
  manager: boolean
  project: { id: string; name: string; site: string }
  client: { name: string; tier: string; phone: string | null }
  estimate: Existing | null
}

const KIND_LABEL: Record<LineKind, string> = { area: 'Sq ft × rate', lump: 'Fixed price', bought: 'Bought-in (qty × rate)' }

function NumInput({ value, onChange, placeholder, className = '' }: { value: number | undefined; onChange: (n: number | undefined) => void; placeholder?: string; className?: string }) {
  const [text, setText] = useState(value === undefined ? '' : String(value))
  useEffect(() => {
    const parsed = text.trim() === '' ? undefined : parseFloat(text)
    if (parsed !== value && !(Number.isNaN(parsed) && value === undefined)) setText(value === undefined ? '' : String(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <input
      value={text} inputMode="decimal" placeholder={placeholder} className={`${inputCls} ${className}`}
      onChange={(e) => {
        const t = e.target.value.replace(/[^0-9.]/g, '')
        setText(t)
        const n = t === '' ? undefined : parseFloat(t)
        onChange(n !== undefined && Number.isFinite(n) ? n : undefined)
      }}
    />
  )
}

function emptyData(refs: Refs, tier: string): EstimateData {
  const c = refs.company
  const t = refs.templates[0]
  const td = refs.tiers.find((x) => x.tier === tier)
  return {
    sections: [{ id: uid(), name: 'KITCHEN', lines: [] }],
    discount: td && td.value > 0 ? { method: 'rate', mode: td.mode, value: td.value } : { method: 'none' },
    tier: tier as Tier,
    schedule: c.default_schedule,
    validityDays: c.default_validity_days,
    completionDays: c.default_completion_days,
    terms: t?.sections ?? [],
    termsName: t?.name,
  }
}

export function EstimateEditor({ refs, manager, project, client, estimate }: Props) {
  const sb = createClient()
  const router = useRouter()
  const [data, setData] = useState<EstimateData>(() => estimate?.data ?? emptyData(refs, client.tier))
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [pick, setPick] = useState({ plywood: refs.plywoods[0]?.id ?? '', item: 'cabinet', lam: 'regular' })
  const status = estimate?.status ?? 'draft'
  const locked = status === 'approved'
  const oldView = !!estimate && estimate.shownVersion !== estimate.currentVersion

  const priced = useMemo(() => priceSections(data.sections, data.discount), [data.sections, data.discount])
  const scheduleOk = scheduleIsValid(data.schedule)
  const stages = paymentSchedule(priced.total, data.schedule)
  const tierRule = refs.tiers.find((t) => t.tier === client.tier)

  function change(fn: (d: EstimateData) => EstimateData) {
    setData((d) => fn(d))
    setDirty(true)
  }
  const setSection = (sid: string, fn: (s: SectionInput) => SectionInput) => change((d) => ({ ...d, sections: d.sections.map((s) => (s.id === sid ? fn(s) : s)) }))
  const setLine = (sid: string, lid: string, patch: Partial<EstimateLine>) => setSection(sid, (s) => ({ ...s, lines: s.lines.map((l) => (l.id === lid ? { ...l, ...patch } : l)) }))
  const addLine = (sid: string, line: Partial<EstimateLine> = {}) => setSection(sid, (s) => ({ ...s, lines: [...s.lines, { id: uid(), desc: '', kind: 'area', rate: 0, ...line }] }))

  // warn before leaving with unsaved work; Ctrl+S saves
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  const saveRef = useRef<() => void>(() => {})
  useEffect(() => {
    const w = window as unknown as { __qeSave?: number }
    w.__qeSave = 1
    const on = () => saveRef.current()
    window.addEventListener('qe:save', on)
    return () => { delete w.__qeSave; window.removeEventListener('qe:save', on) }
  }, [])

  function addFromRateCard(sid: string) {
    const r = refs.rates.find((x) => x.plywood_id === pick.plywood && x.item_type === pick.item && x.laminate === pick.lam)
    if (!r) return toast('No rate for that combination.', 'error')
    const ply = refs.plywoods.find((p) => p.id === pick.plywood)?.name ?? ''
    addLine(sid, { desc: ITEM_TYPES[pick.item] ?? pick.item, kind: 'area', rate: r.rate, itemType: pick.item, plywood: ply, laminate: pick.lam })
  }

  function applyTier() {
    if (!tierRule || tierRule.value <= 0) return toast('This client type has no discount set.', 'error')
    change((d) => ({ ...d, discount: { method: 'rate', mode: tierRule.mode, value: tierRule.value } }))
  }
  const disc = data.discount
  const setDisc = (x: Discount) => change((d) => ({ ...d, discount: x }))

  function applyTemplate(id: string) {
    const t = refs.templates.find((x) => x.id === id)
    if (!t) return
    if (data.terms.length && !confirm('Replace the current terms with this template?')) return
    change((d) => ({ ...d, terms: t.sections, termsName: t.name }))
  }

  async function save() {
    if (locked) return toast('Approved estimates are locked.', 'error')
    if (!priced.lines.length) return toast('Add at least one item.', 'error')
    if (!scheduleOk) return toast('Payment stages must add up to exactly 100%.', 'error')
    if (estimate && !note.trim()) return toast('Write a short reason for this change (e.g. "Client asked for TV unit").', 'error')
    setBusy(true)
    try {
      const { data: { user } } = await sb.auth.getUser()
      if (!user) throw new Error('not signed in')
      const clean: EstimateData = { ...data, tier: client.tier as Tier }
      if (!estimate) {
        const { data: number, error: ne } = await sb.rpc('next_doc_number', { kind: 'estimate' })
        if (ne || !number) throw ne ?? new Error('no number')
        const { data: row, error: ee } = await sb.from('estimates').insert({
          project_id: project.id, number, rate_card_id: refs.rateCardId, created_by: user.id,
          valid_until: addDaysISO(todayISO(), data.validityDays),
        }).select('id').single()
        if (ee || !row) throw ee ?? new Error('insert failed')
        const { error: ve } = await sb.from('estimate_versions').insert({ estimate_id: row.id, version: 1, data: clean, total: priced.total, note: 'First version', created_by: user.id })
        if (ve) throw ve
        await logChange(sb, { entity: 'estimate', entity_id: row.id, project_id: project.id, action: 'created', detail: { number } })
        await logChange(sb, { entity: 'estimate', entity_id: row.id, project_id: project.id, action: 'version', detail: { version: 1, total: priced.total } })
        setDirty(false); toast('Estimate saved')
        router.replace(`/estimates/${row.id}`)
      } else {
        const next = estimate.currentVersion + 1
        const { error: ve } = await sb.from('estimate_versions').insert({ estimate_id: estimate.id, version: next, data: clean, total: priced.total, note: note.trim(), created_by: user.id })
        if (ve) throw ve
        const { error: ue } = await sb.from('estimates').update({ current_version: next }).eq('id', estimate.id)
        if (ue) throw ue
        await logChange(sb, { entity: 'estimate', entity_id: estimate.id, project_id: project.id, action: 'version', detail: { version: next, total: priced.total, note: note.trim() } })
        setDirty(false); setNote(''); toast(`Saved as version ${next}`)
        router.replace(`/estimates/${estimate.id}`); router.refresh()
      }
    } catch (e) {
      console.error(e)
      toast('Could not save. Check your internet and try again.', 'error')
    } finally {
      setBusy(false)
    }
  }
  saveRef.current = save

  async function setStatus(to: 'sent' | 'approved' | 'rejected' | 'draft') {
    if (!estimate) return
    if (dirty && !confirm('You have unsaved changes. They will not be part of this action. Continue?')) return
    let who = ''
    if (to === 'approved') {
      const r = prompt('Who approved it, and how? (e.g. "Mr Naregal, on WhatsApp 6 Dec")')
      if (!r) return
      who = r
    }
    const patch: Record<string, unknown> = { status: to }
    if (to === 'sent') patch.sent_at = new Date().toISOString()
    if (to === 'approved') Object.assign(patch, { approved_at: new Date().toISOString(), approved_name: who, approved_version: estimate.currentVersion })
    const { error } = await sb.from('estimates').update(patch).eq('id', estimate.id)
    if (error) return toast(error.message.includes('owner') ? error.message : 'Could not change the status.', 'error')
    if (to === 'sent') await sb.from('projects').update({ status: 'estimate_sent' }).eq('id', project.id).eq('status', 'enquiry')
    if (to === 'approved') await sb.from('projects').update({ status: 'approved' }).eq('id', project.id).in('status', ['enquiry', 'estimate_sent'])
    await logChange(sb, {
      entity: 'estimate', entity_id: estimate.id, project_id: project.id,
      action: to === 'sent' ? 'sent' : to === 'approved' ? 'approved_manually' : 'status',
      detail: { number: estimate.number, total: priced.total, note: who, to },
    })
    toast('Updated'); router.refresh()
  }

  const secTotal = (id: string) => priced.sections.find((s) => s.id === id)?.subtotal ?? 0
  const terms = fillTerms(data.terms, data)

  return (
    <>
      <div className="space-y-5 print:hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link href={`/projects/${project.id}`} className="text-sm text-muted underline">← {project.name}</Link>
            <h1 className="text-2xl font-semibold text-dark">{estimate ? estimate.number : 'New estimate'}</h1>
            <p className="text-sm text-muted">{client.name} · {tierLabel(client.tier)}{estimate ? ` · version ${estimate.currentVersion}` : ''}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {estimate && <Badge status={status} />}
            {estimate && <button type="button" onClick={() => window.print()} className={btnCls('soft', true)}>Print / Save as PDF</button>}
            {estimate && status === 'draft' && <button type="button" onClick={() => setStatus('sent')} className={btnCls('soft', true)}>Mark as sent</button>}
            {estimate && manager && status !== 'approved' && <button type="button" onClick={() => setStatus('approved')} className={btnCls('soft', true)}>Mark approved</button>}
            {estimate && manager && status === 'approved' && <button type="button" onClick={() => confirm('Reopen this estimate for changes?') && setStatus('draft')} className={btnCls('danger', true)}>Reopen</button>}
          </div>
        </div>

        {locked && <p className="rounded-lg bg-green-50 border border-green-200 p-3 text-sm text-green-900">This estimate is approved and locked. {manager ? 'Use Reopen if the client wants changes.' : 'Ask the owner or father if it must change.'}</p>}
        {oldView && <p className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900">You are looking at version {estimate!.shownVersion}. Saving creates version {estimate!.currentVersion + 1} based on this one. <Link className="underline" href={`/estimates/${estimate!.id}`}>Back to the latest version</Link></p>}

        <fieldset disabled={locked} className="space-y-5 min-w-0">
          <Card className="p-4 grid gap-3 sm:grid-cols-3">
            <Field label="Quote valid for (days)"><NumInput value={data.validityDays} onChange={(n) => change((d) => ({ ...d, validityDays: n ?? 0 }))} /></Field>
            <Field label="Completion time (days)"><NumInput value={data.completionDays} onChange={(n) => change((d) => ({ ...d, completionDays: n ?? 0 }))} /></Field>
            <Field label="Heading note (optional)"><input className={inputCls} value={data.subtitle ?? ''} onChange={(e) => change((d) => ({ ...d, subtitle: e.target.value }))} placeholder="e.g. Interior Carpentry Work" /></Field>
          </Card>

          {data.sections.map((s) => (
            <Card key={s.id} className="p-4 space-y-3">
              <div className="flex items-center gap-2">
                <input className={`${inputCls} !mt-0 font-semibold uppercase`} value={s.name} onChange={(e) => setSection(s.id, (x) => ({ ...x, name: e.target.value }))} aria-label="Room name" />
                <div className="text-sm text-muted whitespace-nowrap tabular-nums">₹{formatINR(secTotal(s.id))}</div>
                <button type="button" className={btnCls('ghost', true)} onClick={() => confirm(`Remove ${s.name || 'this room'} and its items?`) && change((d) => ({ ...d, sections: d.sections.filter((x) => x.id !== s.id) }))}>Remove</button>
              </div>

              {s.lines.map((l, i) => {
                const p = priced.lines.find((x) => x.id === l.id)
                return (
                  <div key={l.id} className="rounded-lg border border-line p-3 space-y-2">
                    <div className="flex gap-2">
                      <span className="text-sm text-muted pt-3">{i + 1}.</span>
                      <input className={`${inputCls} !mt-0`} value={l.desc} onChange={(e) => setLine(s.id, l.id, { desc: e.target.value })} placeholder="Item, e.g. Base cabinets with shutters" aria-label="Item" />
                      <button type="button" className="px-2 text-muted hover:text-danger" aria-label="Remove item" onClick={() => setSection(s.id, (x) => ({ ...x, lines: x.lines.filter((y) => y.id !== l.id) }))}>✕</button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      <label className="text-xs text-muted col-span-2 sm:col-span-1">Type
                        <select className={inputCls} value={l.kind} onChange={(e) => setLine(s.id, l.id, { kind: e.target.value as LineKind })}>
                          {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                      </label>
                      {l.kind === 'area' && (
                        <>
                          <label className="text-xs text-muted">Width (in)
                            <NumInput value={l.widthIn} onChange={(n) => setLine(s.id, l.id, { widthIn: n, ...(n && l.heightIn ? { qty: sqftFromInches(n, l.heightIn) } : {}) })} />
                          </label>
                          <label className="text-xs text-muted">Height (in)
                            <NumInput value={l.heightIn} onChange={(n) => setLine(s.id, l.id, { heightIn: n, ...(n && l.widthIn ? { qty: sqftFromInches(l.widthIn, n) } : {}) })} />
                          </label>
                        </>
                      )}
                      {l.kind !== 'lump' && (
                        <label className="text-xs text-muted">{l.kind === 'area' ? 'Sq ft' : 'Qty'}
                          <NumInput value={l.qty} onChange={(n) => setLine(s.id, l.id, { qty: n })} />
                        </label>
                      )}
                      <label className="text-xs text-muted">{l.kind === 'lump' ? 'Price (₹)' : l.kind === 'area' ? 'Rate / sq ft (₹)' : 'Rate (₹)'}
                        <NumInput value={l.rate} onChange={(n) => setLine(s.id, l.id, { rate: n ?? 0 })} />
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      <input className={`${inputCls} !mt-0 flex-1 min-w-[10rem] !py-1.5 text-sm`} value={l.remark ?? ''} onChange={(e) => setLine(s.id, l.id, { remark: e.target.value })} placeholder="Remark (optional)" aria-label="Remark" />
                      <label className="flex items-center gap-1.5 text-muted"><input type="checkbox" checked={!!l.optional} onChange={(e) => setLine(s.id, l.id, { optional: e.target.checked })} /> Optional (not in total)</label>
                      <span className="ml-auto tabular-nums font-medium">
                        {l.kind === 'area' && p && p.effectiveRate !== l.rate && <span className="text-muted font-normal mr-2">@ ₹{formatINR(p.effectiveRate)}</span>}
                        ₹{formatINR(p?.amount ?? 0)}
                      </span>
                    </div>
                  </div>
                )
              })}

              <div className="flex flex-wrap items-end gap-2 pt-1">
                <button type="button" className={btnCls('soft', true)} onClick={() => addLine(s.id)}>+ Blank item</button>
                <div className="flex flex-wrap items-end gap-2 ml-auto">
                  <select className={`${inputCls} !mt-0 !py-1.5 text-sm w-auto`} value={pick.plywood} onChange={(e) => setPick({ ...pick, plywood: e.target.value })} aria-label="Plywood">
                    {refs.plywoods.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  <select className={`${inputCls} !mt-0 !py-1.5 text-sm w-auto`} value={pick.item} onChange={(e) => setPick({ ...pick, item: e.target.value })} aria-label="Item type">
                    {Object.entries(ITEM_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <select className={`${inputCls} !mt-0 !py-1.5 text-sm w-auto`} value={pick.lam} onChange={(e) => setPick({ ...pick, lam: e.target.value })} aria-label="Laminate">
                    <option value="regular">Regular laminate</option><option value="acrylic">Acrylic</option>
                  </select>
                  <button type="button" className={btnCls('primary', true)} onClick={() => addFromRateCard(s.id)}>+ From rate card</button>
                </div>
              </div>
            </Card>
          ))}
          <button type="button" className={btnCls('soft')} onClick={() => change((d) => ({ ...d, sections: [...d.sections, { id: uid(), name: '', lines: [] }] }))}>+ Add room</button>

          <Card className="p-4 space-y-3">
            <h2 className="font-semibold text-dark">Discount</h2>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Method">
                <select className={inputCls} value={disc.method} onChange={(e) => {
                  const m = e.target.value
                  if (m === 'none') setDisc({ method: 'none' })
                  else if (m === 'rate') setDisc({ method: 'rate', mode: disc.method === 'none' ? 'flat' : disc.mode, value: disc.method === 'none' ? 0 : disc.value })
                  else setDisc({ method: 'final', mode: disc.method === 'none' ? 'percent' : disc.mode, value: disc.method === 'none' ? 0 : disc.value })
                }}>
                  <option value="none">No discount</option>
                  <option value="rate">Lower the sq ft rate</option>
                  <option value="final">Discount on final price</option>
                </select>
              </Field>
              {disc.method !== 'none' && (
                <>
                  <Field label="Type"><select className={inputCls} value={disc.mode} onChange={(e) => setDisc({ ...disc, mode: e.target.value as 'flat' | 'percent' })}><option value="flat">₹ amount</option><option value="percent">Percent</option></select></Field>
                  <Field label={disc.mode === 'flat' ? (disc.method === 'rate' ? '₹ off per sq ft' : '₹ off total') : '% off'}><NumInput value={disc.value} onChange={(n) => setDisc({ ...disc, value: n ?? 0 })} /></Field>
                </>
              )}
              {disc.method === 'final' && <Field label="Label on the estimate"><input className={inputCls} value={disc.label ?? ''} onChange={(e) => setDisc({ ...disc, label: e.target.value })} placeholder="Discount" /></Field>}
            </div>
            <p className="text-xs text-muted">
              {disc.method === 'rate' && 'The client sees only the lower rate, not the discount. Bought-in items and fixed prices are never discounted.'}
              {disc.method === 'final' && 'The client sees a separate discount line. Rates stay as listed.'}
              {disc.method === 'none' && 'Pick a method, or apply this client’s type discount.'}
            </p>
            {tierRule && tierRule.value > 0 && <button type="button" className={btnCls('soft', true)} onClick={applyTier}>Apply {tierLabel(client.tier)} discount ({tierRule.mode === 'flat' ? `₹${tierRule.value}/sq ft` : `${tierRule.value}%`})</button>}
          </Card>

          <Card className="p-4 space-y-3">
            <h2 className="font-semibold text-dark">Payment schedule</h2>
            {data.schedule.map((st, i) => (
              <div key={i} className="grid grid-cols-[1fr_5rem_7rem_auto] gap-2 items-end">
                <input className={`${inputCls} !mt-0`} value={st.label} onChange={(e) => change((d) => ({ ...d, schedule: d.schedule.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) }))} aria-label="Stage" />
                <NumInput value={st.pct} onChange={(n) => change((d) => ({ ...d, schedule: d.schedule.map((x, j) => (j === i ? { ...x, pct: n ?? 0 } : x)) }))} />
                <div className="py-2.5 text-right tabular-nums">₹{formatINR(stages[i]?.amount ?? 0)}</div>
                <button type="button" aria-label="Remove stage" className="px-2 text-muted hover:text-danger pb-2" onClick={() => change((d) => ({ ...d, schedule: d.schedule.filter((_, j) => j !== i) }))}>✕</button>
              </div>
            ))}
            <div className="flex items-center gap-3">
              <button type="button" className={btnCls('soft', true)} onClick={() => change((d) => ({ ...d, schedule: [...d.schedule, { label: 'Stage', pct: 0 }] }))}>+ Add stage</button>
              <span className={`text-sm ${scheduleOk ? 'text-muted' : 'text-danger'}`}>Total {data.schedule.reduce((a, s) => a + (s.pct || 0), 0)}% {scheduleOk ? '✓' : '(must be 100%)'}</span>
            </div>
          </Card>

          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-dark">Terms &amp; conditions</h2>
              <select className={`${inputCls} !mt-0 !py-1.5 text-sm w-auto`} value="" onChange={(e) => e.target.value && applyTemplate(e.target.value)} aria-label="Load a terms template">
                <option value="">{data.termsName ? `Using: ${data.termsName}` : 'Load a template…'}</option>
                {refs.templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <p className="text-xs text-muted">One point per line. <code>{'{validity_days}'}</code>, <code>{'{completion_days}'}</code> and <code>{'{schedule_text}'}</code> fill in automatically from the fields above.</p>
            {data.terms.map((t, i) => (
              <div key={i} className="space-y-1">
                <input className={`${inputCls} !mt-0 font-medium`} value={t.title} onChange={(e) => change((d) => ({ ...d, terms: d.terms.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) }))} aria-label="Section title" />
                <textarea className={inputCls} rows={Math.min(10, t.items.length + 1)} value={t.items.join('\n')} onChange={(e) => change((d) => ({ ...d, terms: d.terms.map((x, j) => (j === i ? { ...x, items: e.target.value.split('\n') } : x)) }))} />
              </div>
            ))}
          </Card>
        </fieldset>

        <Card className="p-4 sticky bottom-16 md:bottom-3 z-10 shadow-lg">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <div>
              <div className="text-2xl font-semibold text-dark"><CountUp value={priced.total} /></div>
              <div className="text-xs text-muted">
                Total{priced.finalDiscount > 0 ? ` after ₹${formatINR(priced.finalDiscount)} discount` : ''}
                {priced.rateDiscountGiven > 0 ? ` · ₹${formatINR(priced.rateDiscountGiven)} saved through rate discount (internal)` : ''}
              </div>
            </div>
            {!locked && (
              <div className="flex flex-1 flex-wrap items-center gap-2 justify-end">
                {estimate && <input className={`${inputCls} !mt-0 sm:max-w-xs`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why this change? (required)" aria-label="Reason for change" />}
                <button type="button" disabled={busy || !dirty && !!estimate} onClick={save} className={btnCls()}>{busy ? 'Saving…' : estimate ? 'Save new version' : 'Save estimate'}</button>
              </div>
            )}
          </div>
        </Card>

        {estimate && estimate.versions.length > 0 && (
          <Card className="divide-y divide-line">
            <h2 className="font-semibold text-dark px-4 py-3">Version history</h2>
            {estimate.versions.map((v) => (
              <Link key={v.version} href={`/estimates/${estimate.id}?v=${v.version}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-light/60">
                <div><span className="font-medium">Version {v.version}</span>{v.version === estimate.currentVersion && <span className="text-muted"> · latest</span>}<div className="text-xs text-muted">{v.note ?? ''} · {fmtDateTime(v.createdAt)}</div></div>
                <span className="tabular-nums">₹{formatINR(v.total)}</span>
              </Link>
            ))}
          </Card>
        )}
      </div>

      <PrintView refs={refs} data={data} priced={priced} client={client} project={project} number={estimate?.number ?? 'DRAFT'} version={estimate?.shownVersion ?? 1} date={estimate?.createdAt} terms={terms} stages={stages} />
    </>
  )
}

function PrintView({ refs, data, priced, client, project, number, version, date, terms, stages }: {
  refs: Refs; data: EstimateData; priced: ReturnType<typeof priceSections>; client: Props['client']; project: Props['project']
  number: string; version: number; date?: string; terms: ReturnType<typeof fillTerms>; stages: { label: string; pct: number; amount: number }[]
}) {
  const c = refs.company
  let n = 0
  return (
    <div className="hidden print:block text-[12px] text-black">
      <div className="flex justify-between border-b pb-2 mb-3">
        <div><div className="text-xl font-bold">{c.company_name}</div><div>{c.tagline}</div><div>{c.phones}{c.website ? ` | ${c.website}` : ''}</div></div>
        <div className="text-right"><div className="text-lg font-bold">ESTIMATE</div><div>{number}{version > 1 ? ` (v${version})` : ''}</div><div>{fmtDate(date ?? new Date())}</div></div>
      </div>
      <div className="mb-3"><b>Client:</b> {client.name}{client.phone ? `, ${client.phone}` : ''}<br /><b>Project:</b> {project.name}{project.site ? `, ${project.site}` : ''}{data.subtitle ? <><br /><b>{data.subtitle}</b></> : null}</div>
      <table className="w-full border-collapse">
        <thead><tr className="bg-gray-200"><th className="border p-1 text-left w-8">#</th><th className="border p-1 text-left">Description</th><th className="border p-1 text-right">Qty / sq ft</th><th className="border p-1 text-right">Rate (₹)</th><th className="border p-1 text-right">Amount (₹)</th></tr></thead>
        <tbody>
          {priced.sections.map((s) => (
            <FragmentRows key={s.id} name={s.name} subtotal={s.subtotal}>
              {s.lines.map((l) => {
                n += 1
                return (
                  <tr key={l.id}>
                    <td className="border p-1">{n}</td>
                    <td className="border p-1">{l.desc}{l.remark ? <div className="text-[11px] text-gray-600">{l.remark}</div> : null}{l.optional ? <div className="text-[11px] italic">Optional, not included in total</div> : null}</td>
                    <td className="border p-1 text-right">{l.kind === 'lump' ? '-' : l.kind === 'area' ? (l.sqft ?? 0) : l.qty}</td>
                    <td className="border p-1 text-right">{l.kind === 'lump' ? '-' : formatINR(l.effectiveRate)}</td>
                    <td className="border p-1 text-right">{formatINR(l.amount)}</td>
                  </tr>
                )
              })}
            </FragmentRows>
          ))}
        </tbody>
      </table>
      <div className="mt-2 ml-auto w-64 space-y-0.5">
        {priced.finalDiscount > 0 && <div className="flex justify-between"><span>Subtotal</span><span>₹{formatINR(priced.subtotal)}</span></div>}
        {priced.finalDiscount > 0 && <div className="flex justify-between"><span>{priced.finalDiscountLabel}</span><span>- ₹{formatINR(priced.finalDiscount)}</span></div>}
        <div className="flex justify-between font-bold text-base border-t pt-1"><span>Total</span><span>₹{formatINR(priced.total)}</span></div>
      </div>
      <div className="mt-1 italic">{amountInWords(priced.total)}</div>
      <div className="mt-3"><b>Payment schedule</b>
        <table className="mt-1 border-collapse"><tbody>{stages.map((s, i) => <tr key={i}><td className="border p-1">{s.label}</td><td className="border p-1 text-right">{s.pct}%</td><td className="border p-1 text-right">₹{formatINR(s.amount)}</td></tr>)}</tbody></table>
      </div>
      {terms.map((t, i) => (
        <div key={i} className="mt-3 break-inside-avoid"><b>{t.title}</b><ul className="list-disc ml-5">{t.items.filter((x) => x.trim()).map((x, j) => <li key={j}>{x}</li>)}</ul></div>
      ))}
    </div>
  )
}

function FragmentRows({ name, subtotal, children }: { name: string; subtotal: number; children: React.ReactNode }) {
  return (
    <>
      <tr className="bg-gray-100"><td colSpan={4} className="border p-1 font-bold">{name}</td><td className="border p-1 text-right font-bold">{formatINR(subtotal)}</td></tr>
      {children}
    </>
  )
}
