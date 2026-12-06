'use client'
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

type T = { id: number; text: string; kind: 'ok' | 'error' }

/** Call from anywhere in the browser: toast('Saved') or toast('Could not save', 'error'). */
export function toast(text: string, kind: 'ok' | 'error' = 'ok') {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('qe:toast', { detail: { text, kind } }))
}

export function Toaster() {
  const [items, setItems] = useState<T[]>([])
  useEffect(() => {
    let n = 0
    const on = (e: Event) => {
      const { text, kind } = (e as CustomEvent).detail
      const id = ++n
      setItems((l) => [...l.slice(-2), { id, text, kind }])
      setTimeout(() => setItems((l) => l.filter((x) => x.id !== id)), kind === 'error' ? 5000 : 2500)
    }
    window.addEventListener('qe:toast', on)
    return () => window.removeEventListener('qe:toast', on)
  }, [])
  return (
    <div className="fixed z-50 bottom-20 md:bottom-6 inset-x-0 flex flex-col items-center gap-2 pointer-events-none px-4" role="status" aria-live="polite">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div key={t.id} initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className={`pointer-events-auto rounded-lg px-4 py-2.5 text-sm shadow-lg text-white ${t.kind === 'error' ? 'bg-danger' : 'bg-dark'}`}>
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
