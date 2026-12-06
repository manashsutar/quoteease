'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'

export const SHORTCUTS: [string, string][] = [
  ['N', 'New estimate'],
  ['C', 'Clients'],
  ['P', 'Projects'],
  ['R', 'Rate card'],
  ['H', 'Home'],
  ['/', 'Search'],
  ['Ctrl + S', 'Save (in the editor)'],
  ['Ctrl + Enter', 'Add a row (in the editor)'],
  ['?', 'Show this list'],
  ['Esc', 'Close'],
]

function typing(t: EventTarget | null) {
  const el = t as HTMLElement | null
  if (!el) return false
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
}

/** Keyboard shortcuts for the laptop. Single keys are ignored while typing in a field. */
export function Shortcuts() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        // Only take over Ctrl+S when a screen (the editor) is listening; otherwise leave the browser's own behaviour alone.
        if ((window as unknown as { __qeSave?: number }).__qeSave) {
          e.preventDefault()
          window.dispatchEvent(new Event('qe:save'))
        }
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        window.dispatchEvent(new Event('qe:add-row'))
        return
      }
      if (e.key === 'Escape') { setOpen(false); return }
      if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return
      const k = e.key.toLowerCase()
      if (e.key === '?') { setOpen((o) => !o); return }
      if (k === '/') {
        const el = document.querySelector<HTMLInputElement>('[data-search]')
        if (el) { e.preventDefault(); el.focus() }
        return
      }
      const go: Record<string, string> = { n: '/estimates/new', c: '/clients', p: '/projects', r: '/rates', h: '/' }
      if (go[k]) { e.preventDefault(); router.push(go[k]) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [router])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}>
          <motion.div role="dialog" aria-label="Keyboard shortcuts" initial={{ scale: 0.96, y: 8 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, opacity: 0 }}
            transition={{ duration: 0.16 }} onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl p-5 w-full max-w-sm shadow-xl">
            <h2 className="font-semibold text-dark mb-3">Keyboard shortcuts</h2>
            <dl className="space-y-1.5 text-sm">
              {SHORTCUTS.map(([k, d]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt><kbd className="rounded border border-line bg-light px-1.5 py-0.5 text-xs">{k}</kbd></dt>
                  <dd className="text-muted">{d}</dd>
                </div>
              ))}
            </dl>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
