import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const configured = Boolean(url && key && import.meta.env.VITE_SHARED_AUTH_EMAIL)

// A publishable/anon key is safe in the browser; RLS is the authorization boundary.
export const supabase = url && key ? createClient(url, key) : null
export const sharedEmail = import.meta.env.VITE_SHARED_AUTH_EMAIL as string | undefined
