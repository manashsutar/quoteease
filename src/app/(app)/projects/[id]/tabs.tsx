'use client'
import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

export function Tabs({ tabs }: { tabs: { key: string; label: string; count?: number; node: React.ReactNode }[] }) {
  const [k, setK] = useState(tabs[0].key)
  const cur = tabs.find((t) => t.key === k) ?? tabs[0]
  return (
    <div>
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map((t) => (
          <button key={t.key} role="tab" aria-selected={t.key === k} onClick={() => setK(t.key)}
            className={`relative whitespace-nowrap px-3.5 py-2.5 text-sm ${t.key === k ? 'text-dark font-semibold' : 'text-muted'}`}>
            {t.label}{t.count ? <span className="ml-1.5 text-xs text-muted">{t.count}</span> : null}
            {t.key === k && <motion.span layoutId="ptab" className="absolute inset-x-2 -bottom-px h-0.5 rounded bg-dark" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={cur.key} role="tabpanel" className="pt-4" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          {cur.node}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
