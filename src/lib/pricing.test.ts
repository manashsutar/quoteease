import { describe, expect, it } from 'vitest'
import {
  amountInWords,
  discountedRate,
  formatINR,
  paymentSchedule,
  priceEstimate,
  sqftFromInches,
  type EstimateLine,
} from './pricing'

const lines: EstimateLine[] = [
  { id: '1', desc: 'Wardrobe', kind: 'area', qty: 50, rate: 1850 },
  { id: '2', desc: 'Loft', kind: 'area', qty: 20, rate: 950 },
  { id: '3', desc: 'Bed with storage', kind: 'lump', rate: 52000 },
  { id: '4', desc: 'Tandem box', kind: 'bought', qty: 3, rate: 5000 },
  { id: '5', desc: 'Pantry unit (optional)', kind: 'bought', qty: 1, rate: 22000, optional: true },
]

describe('sqft', () => {
  it('converts inches to sq ft', () => {
    expect(sqftFromInches(84, 84)).toBe(49)
    expect(sqftFromInches(206, 33)).toBe(47.21)
  })
})

describe('rate discount', () => {
  it('flat rupees off the rate', () => {
    expect(discountedRate(1850, { method: 'rate', mode: 'flat', value: 100 })).toBe(1750)
  })
  it('percent off, rounded to the nearest 5', () => {
    expect(discountedRate(1850, { method: 'rate', mode: 'percent', value: 5 })).toBe(1760)
    expect(discountedRate(850, { method: 'rate', mode: 'percent', value: 2.5 })).toBe(830)
  })
  it('never goes below zero or above the list rate', () => {
    expect(discountedRate(100, { method: 'rate', mode: 'flat', value: 500 })).toBe(0)
    expect(discountedRate(1000, { method: 'rate', mode: 'flat', value: -50 })).toBe(1000)
  })
  it('does nothing for other methods', () => {
    expect(discountedRate(1850, { method: 'final', mode: 'flat', value: 100 })).toBe(1850)
    expect(discountedRate(1850, { method: 'none' })).toBe(1850)
  })
})

describe('priceEstimate', () => {
  it('prices without a discount and skips optional items', () => {
    const p = priceEstimate(lines)
    // 50*1850 + 20*950 + 52000 + 3*5000
    expect(p.total).toBe(92500 + 19000 + 52000 + 15000)
    expect(p.lines[4].included).toBe(false)
    expect(p.totalDiscountGiven).toBe(0)
  })

  it('rate discount touches only area lines', () => {
    const p = priceEstimate(lines, { method: 'rate', mode: 'flat', value: 100 })
    expect(p.lines[0].effectiveRate).toBe(1750)
    expect(p.lines[1].effectiveRate).toBe(850)
    expect(p.lines[2].amount).toBe(52000)
    expect(p.lines[3].amount).toBe(15000)
    expect(p.rateDiscountGiven).toBe(70 * 100)
    expect(p.finalDiscount).toBe(0)
    expect(p.total).toBe(178500 - 7000)
  })

  it('rate override beats the tier discount', () => {
    const withOverride = lines.map((l) => (l.id === '1' ? { ...l, rateOverride: 1700 } : l))
    const p = priceEstimate(withOverride, { method: 'rate', mode: 'flat', value: 100 })
    expect(p.lines[0].effectiveRate).toBe(1700)
    expect(p.lines[1].effectiveRate).toBe(850)
  })

  it('final-price discount is a visible row and leaves rates alone', () => {
    const p = priceEstimate(lines, { method: 'final', mode: 'percent', value: 5, label: 'Festival offer' })
    expect(p.lines[0].effectiveRate).toBe(1850)
    expect(p.subtotal).toBe(178500)
    expect(p.finalDiscount).toBe(8925)
    expect(p.finalDiscountLabel).toBe('Festival offer')
    expect(p.total).toBe(178500 - 8925)
  })

  it('final discount is capped at the subtotal and defaults its label', () => {
    const p = priceEstimate(lines, { method: 'final', mode: 'flat', value: 999999 })
    expect(p.finalDiscount).toBe(178500)
    expect(p.total).toBe(0)
    expect(p.finalDiscountLabel).toBe('Discount')
  })

  it('calculates sq ft from inches when qty is missing', () => {
    const p = priceEstimate([{ id: 'a', desc: 'Box', kind: 'area', widthIn: 84, heightIn: 84, rate: 1000 }])
    expect(p.lines[0].sqft).toBe(49)
    expect(p.total).toBe(49000)
  })

  it('internal discount total adds both methods', () => {
    const p = priceEstimate(lines, { method: 'rate', mode: 'flat', value: 50 })
    expect(p.totalDiscountGiven).toBe(70 * 50)
  })
})

describe('paymentSchedule', () => {
  it('splits 50/40/10 and the last stage absorbs rounding', () => {
    const s = paymentSchedule(302304, [
      { label: 'Advance', pct: 50 },
      { label: 'Mid-work', pct: 40 },
      { label: 'Handover', pct: 10 },
    ])
    expect(s.map((x) => x.amount)).toEqual([151152, 120922, 30230])
    expect(s.reduce((a, x) => a + x.amount, 0)).toBe(302304)
  })
})

describe('Indian formatting', () => {
  it('groups digits the Indian way', () => {
    expect(formatINR(0)).toBe('0')
    expect(formatINR(999)).toBe('999')
    expect(formatINR(1000)).toBe('1,000')
    expect(formatINR(302304)).toBe('3,02,304')
    expect(formatINR(1274713)).toBe('12,74,713')
    expect(formatINR(12345678)).toBe('1,23,45,678')
    expect(formatINR(-150000)).toBe('-1,50,000')
  })
  it('writes amounts in words', () => {
    expect(amountInWords(302304)).toBe('Rupees Three Lakh Two Thousand Three Hundred Four Only')
    expect(amountInWords(1274713)).toBe(
      'Rupees Twelve Lakh Seventy-Four Thousand Seven Hundred Thirteen Only',
    )
    expect(amountInWords(10000000)).toBe('Rupees One Crore Only')
    expect(amountInWords(0)).toBe('Rupees Zero Only')
  })
})

import { priceSections } from './pricing'
describe('priceSections', () => {
  it('prices rooms, keeps subtotals and applies the discount across the whole estimate', () => {
    const p = priceSections(
      [
        { id: 'a', name: 'KITCHEN', lines: [{ id: '1', desc: 'Base', kind: 'area', qty: 10, rate: 2000 }] },
        { id: 'b', name: 'BEDROOM', lines: [{ id: '2', desc: 'Wardrobe', kind: 'area', qty: 20, rate: 1400 }, { id: '3', desc: 'Opt', kind: 'lump', rate: 5000, optional: true }] },
      ],
      { method: 'rate', mode: 'flat', value: 100 },
    )
    expect(p.sections[0].subtotal).toBe(10 * 1900)
    expect(p.sections[1].subtotal).toBe(20 * 1300)
    expect(p.sections[1].lines).toHaveLength(2)
    expect(p.total).toBe(19000 + 26000)
    expect(p.rateDiscountGiven).toBe(3000)
  })
})

import { scheduleIsValid } from './pricing'
describe('robustness', () => {
  it('treats blank or invalid numbers as zero instead of producing NaN', () => {
    const p = priceEstimate([
      { id: 'a', desc: 'x', kind: 'area', qty: NaN, rate: 1000 },
      { id: 'b', desc: 'y', kind: 'bought', qty: 2, rate: Number.NaN },
      { id: 'c', desc: 'z', kind: 'lump', rate: 500 },
    ])
    expect(p.total).toBe(500)
    expect(Number.isNaN(p.total)).toBe(false)
  })
  it('an explicit zero area stays zero even when inches are given', () => {
    const p = priceEstimate([{ id: 'a', desc: 'x', kind: 'area', qty: 0, widthIn: 100, heightIn: 100, rate: 1000 }])
    expect(p.total).toBe(0)
  })
  it('validates a payment schedule', () => {
    expect(scheduleIsValid([{ pct: 50 }, { pct: 40 }, { pct: 10 }])).toBe(true)
    expect(scheduleIsValid([{ pct: 50 }, { pct: 40 }])).toBe(false)
    expect(scheduleIsValid([{ pct: 70 }, { pct: 40 }])).toBe(false)
    expect(scheduleIsValid([])).toBe(false)
  })
})
