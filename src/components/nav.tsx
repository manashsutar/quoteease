'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion } from 'framer-motion'

export type NavItem = { href: string; label: string }

const active = (path: string, href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(href + '/'))

export function TopNav({ items }: { items: NavItem[] }) {
  const path = usePathname()
  return (
    <nav className="hidden md:flex gap-1 text-sm" aria-label="Main">
      {items.map((n) => (
        <Link key={n.href} href={n.href} className="relative px-3 py-1.5 rounded-md hover:bg-white/10">
          {active(path, n.href) && <motion.span layoutId="topnav" className="absolute inset-0 rounded-md bg-white/15" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          <span className="relative">{n.label}</span>
        </Link>
      ))}
    </nav>
  )
}

export function BottomNav({ items }: { items: NavItem[] }) {
  const path = usePathname()
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-line grid text-xs" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }} aria-label="Main">
      {items.map((n) => (
        <Link key={n.href} href={n.href} className={`relative py-3.5 text-center active:bg-light ${active(path, n.href) ? 'text-dark font-semibold' : 'text-muted'}`}>
          {active(path, n.href) && <motion.span layoutId="botnav" className="absolute top-0 inset-x-4 h-0.5 rounded bg-dark" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          {n.label}
        </Link>
      ))}
    </nav>
  )
}
