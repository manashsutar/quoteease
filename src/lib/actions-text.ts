import { formatINR } from './pricing'

/** Turns a change_log row into one readable sentence. */
export function actionText(entity: string, action: string, d: Record<string, unknown> | null): string {
  const t = d?.total != null ? ` (₹${formatINR(Number(d.total))})` : ''
  switch (`${entity}.${action}`) {
    case 'project.created': return `Project created: ${d?.name ?? ''}`
    case 'project.status': return `Status changed from ${d?.from} to ${d?.to}`
    case 'estimate.created': return `Estimate ${d?.number ?? ''} created`
    case 'estimate.version': return `Estimate saved as version ${d?.version}${t}${d?.note ? ' — ' + d.note : ''}`
    case 'estimate.sent': return `Estimate ${d?.number ?? ''} sent to client${t}`
    case 'estimate.approved_by_client': return `Approved by client ${d?.name ?? ''} (version ${d?.version})${t}`
    case 'estimate.approved_manually': return `Marked approved manually${d?.note ? ' — ' + d.note : ''}`
    case 'estimate.client_requested_changes': return `Client asked for changes: "${d?.message ?? ''}"`
    case 'estimate.status': return `Estimate status set to ${d?.to}`
    case 'estimate.discount': return `Discount changed: ${d?.summary ?? ''}`
    case 'bill.created': return `Bill ${d?.number ?? ''} created${t}`
    case 'bill.issued': return `Bill ${d?.number ?? ''} issued${t}`
    case 'bill.updated': return `Bill updated${t}${d?.note ? ' — ' + d.note : ''}`
    case 'payment.added': return `Payment of ₹${formatINR(Number(d?.amount ?? 0))} received by ${d?.mode ?? ''}${d?.stage ? ' (' + d.stage + ')' : ''}`
    case 'payment.deleted': return `Payment of ₹${formatINR(Number(d?.amount ?? 0))} removed`
    case 'material.created': return `Material list created`
    case 'labour.created': return `Labour contract created for ${d?.team ?? ''}`
    case 'rate.updated': return `Rate changed: ${d?.what ?? ''} from ₹${d?.from} to ₹${d?.to}`
    case 'client.created': return `Client created`
    case 'client.tier_changed': return `Client type changed from ${d?.from} to ${d?.to}`
    default: return `${entity} ${action.replace(/_/g, ' ')}`
  }
}
