export const TIERS = [
  { value: 'standard', label: 'Standard' },
  { value: 'friend', label: 'Friend' },
  { value: 'family_friend', label: 'Family friend' },
  { value: 'family', label: 'Family' },
] as const

export const tierLabel = (v: string) => TIERS.find((t) => t.value === v)?.label ?? v

export const ITEM_TYPES: Record<string, string> = {
  cabinet: 'Kitchen / wardrobe / cabinet',
  loft: 'Loft',
  puja_regular: 'Puja mandir (regular)',
  puja_designed: 'Puja mandir (over-designed)',
  tv_regular: 'TV unit (regular)',
  tv_designed: 'TV unit (over-designed)',
}
