import { createClient } from '@/lib/supabase/server'
import { ITEM_TYPES, tierLabel } from '@/lib/constants'
import { formatINR } from '@/lib/pricing'

export default async function RatesPage() {
  const supabase = await createClient()
  const [{ data: card }, { data: plywoods }, { data: tiers }] = await Promise.all([
    supabase.from('rate_cards').select('id, name, effective_from').eq('active', true).order('effective_from', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('plywoods').select('id, name, warranty_years').order('sort'),
    supabase.from('discount_tiers').select('tier, mode, value'),
  ])
  const { data: rates } = card
    ? await supabase.from('rates').select('plywood_id, item_type, laminate, rate').eq('rate_card_id', card.id)
    : { data: [] }
  const get = (pid: string, item: string, lam: string) => rates?.find((r) => r.plywood_id === pid && r.item_type === item && r.laminate === lam)?.rate
  const cell = (n?: number) => (n === undefined ? '–' : formatINR(n))
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-dark">Rate card</h1>
        {card && <p className="text-sm text-muted">{card.name} · from {card.effective_from} · ₹ per sq ft</p>}
      </div>
      <div className="overflow-x-auto bg-white border border-line rounded-xl">
        <table className="w-full text-sm">
          <thead className="bg-light text-dark">
            <tr>
              <th className="text-left px-3 py-2 sticky left-0 bg-light">Plywood</th>
              {Object.entries(ITEM_TYPES).map(([k, label]) => (
                <th key={k} className="px-3 py-2 text-right whitespace-nowrap font-medium">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {plywoods?.map((p) => (
              <tr key={p.id}>
                <td className="px-3 py-2 sticky left-0 bg-white whitespace-nowrap">
                  <div className="font-medium">{p.name}</div>
                  <div className="text-xs text-muted">{p.warranty_years ? `${p.warranty_years} yr warranty` : 'No warranty listed'}</div>
                </td>
                {Object.keys(ITEM_TYPES).map((k) => (
                  <td key={k} className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                    {cell(get(p.id, k, 'regular'))}
                    {get(p.id, k, 'acrylic') !== undefined && (
                      <div className="text-xs text-muted">acrylic {cell(get(p.id, k, 'acrylic'))}</div>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <h2 className="font-semibold text-dark mb-2">Client discounts</h2>
        <ul className="bg-white border border-line rounded-xl divide-y divide-line text-sm">
          {['family', 'family_friend', 'friend', 'standard'].map((t) => {
            const row = tiers?.find((x) => x.tier === t)
            return (
              <li key={t} className="flex justify-between px-4 py-2.5">
                <span>{tierLabel(t)}</span>
                <span className="tabular-nums">{row ? (row.mode === 'flat' ? `₹${row.value} off per sq ft` : `${row.value}% off`) : '–'}</span>
              </li>
            )
          })}
        </ul>
      </div>
      <p className="text-sm text-muted">Editing rates comes in the next update.</p>
    </div>
  )
}
