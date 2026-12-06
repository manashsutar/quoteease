import Link from 'next/link'
import { STATUS_LABEL } from '@/lib/types'

export const inputCls =
  'mt-1 w-full rounded-lg border border-line bg-white px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-sage disabled:bg-light disabled:text-muted'

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted mt-1">{hint}</span>}
    </label>
  )
}

const BTN = {
  primary: 'bg-dark text-white hover:bg-dark/90',
  soft: 'bg-light text-dark hover:bg-line',
  danger: 'bg-white text-danger border border-danger/40 hover:bg-danger/5',
  ghost: 'text-dark hover:bg-light',
}
export function btnCls(kind: keyof typeof BTN = 'primary', small = false) {
  return `inline-flex items-center justify-center rounded-lg font-medium transition active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none ${small ? 'px-3 py-1.5 text-sm' : 'px-4 py-2.5'} ${BTN[kind]}`
}
export function LinkBtn({ href, children, kind = 'primary', small }: { href: string; children: React.ReactNode; kind?: keyof typeof BTN; small?: boolean }) {
  return <Link href={href} className={btnCls(kind, small)}>{children}</Link>
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-white border border-line rounded-xl ${className}`}>{children}</div>
}

export function PageHead({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
      <div>
        <h1 className="text-2xl font-semibold text-dark">{title}</h1>
        {sub && <p className="text-sm text-muted">{sub}</p>}
      </div>
      <div className="flex gap-2 flex-wrap">{children}</div>
    </div>
  )
}

const BADGE: Record<string, string> = {
  approved: 'bg-green-100 text-green-800', paid: 'bg-green-100 text-green-800', closed: 'bg-line text-muted',
  sent: 'bg-amber-100 text-amber-800', estimate_sent: 'bg-amber-100 text-amber-800', issued: 'bg-amber-100 text-amber-800',
  draft: 'bg-light text-dark', enquiry: 'bg-light text-dark', in_progress: 'bg-sky-100 text-sky-800', handover: 'bg-sky-100 text-sky-800',
  rejected: 'bg-red-100 text-red-800', superseded: 'bg-line text-muted',
}
export function Badge({ status, text }: { status?: string; text?: string }) {
  const k = status ?? ''
  return <span className={`text-xs rounded-full px-2.5 py-1 whitespace-nowrap ${BADGE[k] ?? 'bg-light text-dark'}`}>{text ?? STATUS_LABEL[k] ?? k}</span>
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-muted bg-white border border-line rounded-xl p-6 text-center">{children}</p>
}
