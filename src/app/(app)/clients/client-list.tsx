'use client'
import Link from 'next/link'
import { useState } from 'react'
import { tierLabel } from '@/lib/constants'
import { Badge, Empty, inputCls, Card } from '@/components/ui'
import { Stagger, StaggerItem } from '@/components/motion'

export function ClientList({ clients }: { clients: { id: string; name: string; phone: string | null; tier: string }[] }) {
  const [q, setQ] = useState('')
  const list = clients.filter((c) => (c.name + ' ' + (c.phone ?? '')).toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="space-y-3">
      <input data-search value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or phone   ( press / )" className={inputCls + ' mt-0'} aria-label="Search clients" />
      {!list.length ? (
        <Empty>{clients.length ? 'No client matches your search.' : 'No clients yet. Add your first one.'}</Empty>
      ) : (
        <Card>
          <Stagger as="ul" className="divide-y divide-line">
            {list.map((c) => (
              <StaggerItem as="li" key={c.id}>
                <Link href={`/clients/${c.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-light/60">
                  <div>
                    <div className="font-medium">{c.name}</div>
                    <div className="text-sm text-muted">{c.phone || 'No phone'}</div>
                  </div>
                  <Badge text={tierLabel(c.tier)} />
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        </Card>
      )}
    </div>
  )
}
