import { cache } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Role } from './types'

/** Signed-in user and profile for server pages. Redirects to /login if there is none. */
export const getSession = cache(async () => {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: profile } = await supabase.from('profiles').select('id, full_name, role').eq('id', user.id).single()
  if (!profile) redirect('/login')
  return { supabase, user, profile: profile as { id: string; full_name: string; role: Role }, manager: profile.role !== 'sales', owner: profile.role === 'owner' }
})
