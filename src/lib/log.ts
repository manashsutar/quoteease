import type { SupabaseClient } from '@supabase/supabase-js'

/** Adds a row to the change log from the browser. Never blocks the user if it fails. */
export async function logChange(
  sb: SupabaseClient,
  e: { entity: string; entity_id?: string | null; action: string; detail?: unknown; project_id?: string | null },
) {
  try {
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return
    await sb.from('change_log').insert({ ...e, detail: e.detail ?? null, actor: user.id })
  } catch {
    /* logging must never break the action */
  }
}
