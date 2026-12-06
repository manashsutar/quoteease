'use server'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const schema = z.object({
  name: z.string().trim().min(2, 'Enter the client name.'),
  phone: z.string().trim().optional(),
  email: z.union([z.literal(''), z.string().trim().email('That email does not look right.')]).optional(),
  address: z.string().trim().optional(),
  tier: z.enum(['standard', 'friend', 'family_friend', 'family']),
})

export async function createClientRecord(_prev: { error?: string } | undefined, formData: FormData) {
  const parsed = schema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const v = parsed.data
  const { data, error } = await supabase
    .from('clients')
    .insert({ name: v.name, phone: v.phone || null, email: v.email || null, address: v.address || null, tier: v.tier, created_by: user.id })
    .select('id')
    .single()
  if (error) return { error: 'Could not save the client. Try again.' }
  await supabase.from('change_log').insert({ entity: 'client', entity_id: data.id, action: 'created', detail: { name: v.name, tier: v.tier }, actor: user.id })
  redirect(`/clients/${data.id}`)
}
