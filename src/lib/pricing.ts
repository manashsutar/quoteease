/**
 * QuoteEase pricing engine.
 * Every rupee shown anywhere in the app is calculated here, never by the AI and never in the UI.
 * Amounts are whole rupees (each line is rounded once, totals are sums of rounded lines).
 */

export type LineKind =
  | 'area' //   sq ft x rate. Eligible for the rate discount.
  | 'lump' //   fixed price (beds, wall treatments...). Never discounted.
  | 'bought' // bought-in item, quantity x rate, no margin. Never discounted.

export interface EstimateLine {
  id: string
  desc: string
  kind: LineKind
  /** For 'area' lines: size in inches. If both are set and sqft is empty, sqft is calculated. */
  widthIn?: number
  heightIn?: number
  /** sq ft for 'area', quantity for 'bought', ignored for 'lump' */
  qty?: number
  /** list rate per sq ft / per unit, or the lump-sum amount for 'lump' */
  rate: number
  /** optional items are listed but excluded from totals until accepted */
  optional?: boolean
  /** manual rate that wins over any tier discount (area lines only) */
  rateOverride?: number
  /** free-text extras shown on the document */
  remark?: string
  size?: string // e.g. 84" x 84"
  unit?: string // nos, sets...
  /** what it is made of, used by the material list */
  itemType?: string
  plywood?: string
  laminate?: string
}

export type DiscountMode = 'flat' | 'percent'

export type Discount =
  | { method: 'none' }
  /** lowers the sq ft rate on every 'area' line; the client sees only the final rate */
  | { method: 'rate'; mode: DiscountMode; value: number }
  /** a visible row subtracted from the total */
  | { method: 'final'; mode: DiscountMode; value: number; label?: string }

export interface PricingOptions {
  /** round discounted percentage rates to this step. Default 5 (1757.5 becomes 1760) */
  roundRateTo?: number
}

export interface PricedLine extends EstimateLine {
  sqft?: number
  /** rate the client sees */
  effectiveRate: number
  /** list rate x qty, before any discount */
  listAmount: number
  /** amount the client pays for this line */
  amount: number
  included: boolean
}

export interface PricedEstimate {
  lines: PricedLine[]
  /** sum of included lines at list rates */
  listSubtotal: number
  /** discount applied through lower rates (internal view) */
  rateDiscountGiven: number
  /** sum of included lines at effective rates, before any final-price discount */
  subtotal: number
  /** visible final-price discount */
  finalDiscount: number
  finalDiscountLabel?: string
  total: number
  /** all discount given, either method (internal view) */
  totalDiscountGiven: number
}

const fin = (n: number | undefined) => (typeof n === 'number' && Number.isFinite(n) ? n : 0)
const r0 = (n: number) => Math.round(fin(n))
const r2 = (n: number) => Math.round(n * 100) / 100

export function sqftFromInches(widthIn: number, heightIn: number): number {
  return r2((widthIn * heightIn) / 144)
}

export function discountedRate(
  listRate: number,
  discount: Discount,
  opts: PricingOptions = {},
): number {
  if (discount.method !== 'rate' || discount.value <= 0) return listRate
  const step = opts.roundRateTo ?? 5
  let rate: number
  if (discount.mode === 'flat') {
    rate = listRate - discount.value
  } else {
    const raw = listRate * (1 - discount.value / 100)
    rate = step > 0 ? Math.round(raw / step) * step : raw
  }
  return Math.max(0, Math.min(listRate, rate))
}

export function priceEstimate(
  lines: EstimateLine[],
  discount: Discount = { method: 'none' },
  opts: PricingOptions = {},
): PricedEstimate {
  const priced: PricedLine[] = lines.map((l) => {
    const included = !l.optional
    let sqft: number | undefined
    let qty = fin(l.qty)
    if (l.kind === 'area') {
      sqft = l.qty !== undefined && l.qty !== null ? fin(l.qty) : l.widthIn && l.heightIn ? sqftFromInches(fin(l.widthIn), fin(l.heightIn)) : 0
      qty = sqft
    }
    let effectiveRate = fin(l.rate)
    if (l.kind === 'area') {
      effectiveRate =
        l.rateOverride !== undefined ? l.rateOverride : discountedRate(l.rate, discount, opts)
    }
    const listAmount = l.kind === 'lump' ? r0(l.rate) : r0(qty * fin(l.rate))
    const amount = l.kind === 'lump' ? r0(l.rate) : r0(qty * effectiveRate)
    return { ...l, sqft, effectiveRate, listAmount, amount, included }
  })

  const inc = priced.filter((l) => l.included)
  const listSubtotal = inc.reduce((s, l) => s + l.listAmount, 0)
  const subtotal = inc.reduce((s, l) => s + l.amount, 0)
  const rateDiscountGiven = listSubtotal - subtotal

  let finalDiscount = 0
  let finalDiscountLabel: string | undefined
  if (discount.method === 'final' && discount.value > 0) {
    finalDiscount =
      discount.mode === 'flat' ? r0(discount.value) : r0((subtotal * discount.value) / 100)
    finalDiscount = Math.min(finalDiscount, subtotal)
    finalDiscountLabel = discount.label?.trim() || 'Discount'
  }

  return {
    lines: priced,
    listSubtotal,
    rateDiscountGiven,
    subtotal,
    finalDiscount,
    finalDiscountLabel,
    total: subtotal - finalDiscount,
    totalDiscountGiven: rateDiscountGiven + finalDiscount,
  }
}

export interface SectionInput {
  id: string
  name: string
  lines: EstimateLine[]
}
export interface PricedSection {
  id: string
  name: string
  lines: PricedLine[]
  subtotal: number
}

/** Prices an estimate made of named sections (rooms). Discounts act on the whole estimate. */
export function priceSections(
  sections: SectionInput[],
  discount: Discount = { method: 'none' },
  opts: PricingOptions = {},
): PricedEstimate & { sections: PricedSection[] } {
  const priced = priceEstimate(sections.flatMap((s) => s.lines), discount, opts)
  let i = 0
  const out = sections.map((s) => {
    const lines = s.lines.map(() => priced.lines[i++])
    return { id: s.id, name: s.name, lines, subtotal: lines.filter((l) => l.included).reduce((a, l) => a + l.amount, 0) }
  })
  return { ...priced, sections: out }
}

/** Splits a total across stages. Percentages are rounded to whole rupees and the last stage absorbs the remainder. */
export function paymentSchedule(
  total: number,
  stages: { label: string; pct: number }[],
): { label: string; pct: number; amount: number }[] {
  let used = 0
  return stages.map((s, i) => {
    const amount = i === stages.length - 1 ? total - used : r0((total * s.pct) / 100)
    used += amount
    return { ...s, amount }
  })
}

/** True when the stages are whole-number percentages that add up to exactly 100. */
export function scheduleIsValid(stages: { pct: number }[]): boolean {
  return stages.length > 0 && stages.every((s) => Number.isFinite(s.pct) && s.pct > 0) && Math.abs(stages.reduce((a, s) => a + s.pct, 0) - 100) < 1e-9
}

/** 1234567 -> "12,34,567" (Indian grouping) */
export function formatINR(n: number): string {
  const neg = n < 0
  const s = String(Math.abs(Math.round(n)))
  let out: string
  if (s.length <= 3) out = s
  else {
    const last3 = s.slice(-3)
    const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')
    out = rest + ',' + last3
  }
  return (neg ? '-' : '') + out
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven',
  'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
]
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function below100(n: number): string {
  if (n < 20) return ONES[n]
  return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '')
}
function below1000(n: number): string {
  const h = Math.floor(n / 100)
  const rest = n % 100
  return [h ? ONES[h] + ' Hundred' : '', rest ? below100(rest) : ''].filter(Boolean).join(' ')
}

/** 302304 -> "Rupees Three Lakh Two Thousand Three Hundred Four Only" */
export function amountInWords(n: number): string {
  n = Math.round(n)
  if (n === 0) return 'Rupees Zero Only'
  if (n < 0) return 'Minus ' + amountInWords(-n)
  const crore = Math.floor(n / 10000000)
  const lakh = Math.floor((n % 10000000) / 100000)
  const thousand = Math.floor((n % 100000) / 1000)
  const rest = n % 1000
  const parts = [
    crore ? below1000(crore) + ' Crore' : '',
    lakh ? below100(lakh) + ' Lakh' : '',
    thousand ? below100(thousand) + ' Thousand' : '',
    rest ? below1000(rest) : '',
  ].filter(Boolean)
  return 'Rupees ' + parts.join(' ') + ' Only'
}
