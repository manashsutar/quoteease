import type { Discount, SectionInput } from './pricing'

export type Role = 'owner' | 'father' | 'sales'
export type Tier = 'standard' | 'friend' | 'family_friend' | 'family'
export type ProjectStatus = 'enquiry' | 'estimate_sent' | 'approved' | 'in_progress' | 'handover' | 'closed'
export type EstimateStatus = 'draft' | 'sent' | 'approved' | 'rejected' | 'superseded'

export interface ScheduleStage { label: string; pct: number }
export interface TermsSection { title: string; items: string[] }

/** Everything inside one estimate version (stored as JSON in estimate_versions.data). */
export interface EstimateData {
  sections: SectionInput[]
  discount: Discount
  tier: Tier
  schedule: ScheduleStage[]
  validityDays: number
  completionDays: number
  terms: TermsSection[]
  termsName?: string
  subtitle?: string
  summaryNote?: string
  /** how the estimate is described to the client, e.g. "Interior Carpentry Work (Labour Only)" */
  labourOnly?: boolean
}

export type BillChange = 'same' | 'added' | 'removed' | 'qty' | 'rate'
export interface BillLineMeta { change: BillChange; reason?: string; baseQty?: number; baseRate?: number }
export interface BillData {
  sections: (SectionInput & { meta?: Record<string, BillLineMeta> })[]
  discount: Discount
  notes: string
  fromEstimate?: { number: string; version: number; total: number }
}

export interface Company {
  company_name: string
  tagline: string
  phones: string
  website: string
  email: string | null
  address: string | null
  estimate_prefix: string
  bill_prefix: string
  default_validity_days: number
  default_completion_days: number
  default_schedule: ScheduleStage[]
}

export interface PayTo {
  account_name?: string | null
  bank_name?: string | null
  account_no?: string | null
  ifsc?: string | null
  upi_id?: string | null
  qr_image?: string | null
}

export const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))

export const STATUS_LABEL: Record<string, string> = {
  enquiry: 'Enquiry', estimate_sent: 'Estimate sent', approved: 'Approved', in_progress: 'In progress', handover: 'Handover', closed: 'Closed',
  draft: 'Draft', sent: 'Sent', rejected: 'Rejected', superseded: 'Superseded', issued: 'Issued', paid: 'Paid',
}
