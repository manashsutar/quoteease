'use client'
import Link from 'next/link'
import { useState } from 'react'
import { STATUS_LABEL } from '@/lib/types'
import { Badge, Card, Empty, inputCls } from '@/components/ui'
import { Stagger, StaggerItem } from '@/components/motion'

type Row = { id: string; name: string; status: string; site: string | null; client: string }
const FILTERS = ['all', 'enquiry', 'estimate_sent', 'approved', 'in_progress', 'handover', 'closed']

export function ProjectList({ rows }: { rows: Row[] }) {
  const [q, setQ] = useState('')
  const [f, setF] = useState('all')
  const list = rows.filter((r) => (f === 'all' || r.status === f) && (r.name + ' ' + r.client + ' ' + (r.site ?? '')).toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="space-y-3">
      <input data-search value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search project, client or address   ( press / )" className={inputCls + ' mt-0'} aria-label="Search projects" />
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {FILTERS.map((s) => (
          <button key={s} onClick={() => setF(s)} className={`whitespace-nowrap rounded-full px-3 py-1 text-sm border transition ${f === s ? 'bg-dark text-white border-dark' : 'bg-white border-line text-dark'}`}>
            {s === 'all' ? 'All' : STATUS_LABEL[s]}
          </button>
        ))}
      </div>
      {!list.length ? <Empty>{rows.length ? 'No project matches.' : 'No projects yet. Open a client and add a project.'}</Empty> : (
        <Card>
          <Stagger as="ul" className="divide-y divide-line" key={f}>
            {list.map((r) => (
              <StaggerItem as="li" key={r.id}>
                <Link href={`/projects/${r.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-light/60">
                  <div><div className="font-medium">{r.name}</div><div className="text-sm text-muted">{r.client}{r.site ? ` · ${r.site}` : ''}</div></div>
                  <Badge status={r.status} />
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        </Card>
      )}
    </div>
  )
}
