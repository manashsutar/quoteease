'use client'
import { useActionState } from 'react'
import { createClientRecord } from '../actions'
import { TIERS } from '@/lib/constants'
import { btnCls, Field, inputCls, PageHead } from '@/components/ui'

export default function NewClient() {
  const [state, action, pending] = useActionState(createClientRecord, undefined)
  return (
    <form action={action} className="max-w-lg space-y-4">
      <PageHead title="New client" />
      <Field label="Name"><input name="name" required autoFocus className={inputCls} /></Field>
      <Field label="Phone"><input name="phone" type="tel" inputMode="tel" className={inputCls} /></Field>
      <Field label="Email (optional)"><input name="email" type="email" className={inputCls} /></Field>
      <Field label="Address"><textarea name="address" rows={2} className={inputCls} /></Field>
      <Field label="Client type (sets the discount)">
        <select name="tier" defaultValue="standard" className={inputCls}>
          {TIERS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </Field>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button disabled={pending} className={btnCls()}>{pending ? 'Saving…' : 'Save client'}</button>
    </form>
  )
}
