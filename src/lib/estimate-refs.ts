import type { SupabaseClient } from '@supabase/supabase-js'
import type { Company, TermsSection } from './types'

export interface Refs {
  company: Company
  rateCardId: string | null
  plywoods: { id: string; name: string }[]
  rates: { plywood_id: string; item_type: string; laminate: string; rate: number }[]
  tiers: { tier: string; mode: 'flat' | 'percent'; value: number }[]
  templates: { id: string; name: string; sections: TermsSection[] }[]
}

/** Everything the estimate editor needs besides the estimate itself. */
export async function loadRefs(sb: SupabaseClient): Promise<Refs> {
  const [{ data: company }, { data: card }, { data: plywoods }, { data: tiers }, { data: templates }] = await Promise.all([
    sb.from('company_settings').select('*').eq('id', 1).single(),
    sb.from('rate_cards').select('id').eq('active', true).order('effective_from', { ascending: false }).limit(1).maybeSingle(),
    sb.from('plywoods').select('id, name').order('sort'),
    sb.from('discount_tiers').select('tier, mode, value'),
    sb.from('terms_templates').select('id, name, sections').order('sort'),
  ])
  const { data: rates } = card ? await sb.from('rates').select('plywood_id, item_type, laminate, rate').eq('rate_card_id', card.id) : { data: [] }
  return {
    company: company as Company,
    rateCardId: card?.id ?? null,
    plywoods: plywoods ?? [],
    rates: rates ?? [],
    tiers: (tiers ?? []).map((t) => ({ tier: t.tier, mode: t.mode, value: Number(t.value) })),
    templates: (templates ?? []) as Refs['templates'],
  }
}

export function scheduleText(schedule: { label: string; pct: number }[]) {
  return schedule.map((s) => `${s.pct}% ${s.label.charAt(0).toLowerCase() + s.label.slice(1)}`).join(', ')
}

/** Replaces {validity_days}, {schedule_text}, {completion_days} in the terms. */
export function fillTerms(terms: TermsSection[], v: { validityDays: number; completionDays: number; schedule: { label: string; pct: number }[] }): TermsSection[] {
  const rep = (s: string) =>
    s.replaceAll('{validity_days}', String(v.validityDays)).replaceAll('{completion_days}', String(v.completionDays)).replaceAll('{schedule_text}', scheduleText(v.schedule))
  return terms.map((t) => ({ title: t.title, items: t.items.map(rep) }))
}
