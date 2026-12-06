'use client'
import { animate, AnimatePresence, motion, MotionConfig, useInView, useMotionValue, useTransform } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { formatINR } from '@/lib/pricing'

export { AnimatePresence, motion }

/** Wrap the whole app: users who prefer reduced motion get no animation. */
export function Motion({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}

/** Fades and lifts content when a page opens (used from template.tsx, so it runs on every navigation). */
export function PageFade({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: 'easeOut' }}>
      {children}
    </motion.div>
  )
}

/** Reveals its content as it scrolls into view. */
export function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.28, delay, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  )
}

/** A list whose rows rise in one after another. Use <StaggerItem> for the rows. */
export function Stagger({ children, className, as = 'div' }: { children: React.ReactNode; className?: string; as?: 'div' | 'ul' }) {
  const Comp = as === 'ul' ? motion.ul : motion.div
  return (
    <Comp className={className} initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.04 } } }}>
      {children}
    </Comp>
  )
}
export function StaggerItem({ children, className, as = 'div' }: { children: React.ReactNode; className?: string; as?: 'div' | 'li' }) {
  const Comp = as === 'li' ? motion.li : motion.div
  return (
    <Comp className={className} variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.2 } } }}>
      {children}
    </Comp>
  )
}

/** Number that counts smoothly to its new value (rupees, Indian grouping). */
export function CountUp({ value, prefix = '₹', className }: { value: number; prefix?: string; className?: string }) {
  const mv = useMotionValue(value)
  const text = useTransform(mv, (v) => prefix + formatINR(Math.round(v)))
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; mv.set(value); return }
    const c = animate(mv, value, { duration: 0.45, ease: 'easeOut' })
    return () => c.stop()
  }, [value, mv])
  return <motion.span className={className}>{text}</motion.span>
}

/** Grey placeholder shape shown while data loads. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-line/70 ${className}`} aria-hidden />
}

export function useReveal<T extends Element>() {
  const ref = useRef<T>(null)
  const seen = useInView(ref, { once: true })
  return { ref, seen }
}
