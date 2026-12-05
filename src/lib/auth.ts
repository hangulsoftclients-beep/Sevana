import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/*
 * Email codes are sent by Supabase Auth.
 * In preview mode (VITE_PREVIEW_MODE=true) no email is sent and any
 * 6-digit code is accepted.
 */
// The project URL and publishable key are public by design (row level security protects the data),
// so they are kept here as defaults. Environment variables override them, e.g. for a staging project.
// Set VITE_PREVIEW_MODE=true to build without a backend.
const DEFAULT_URL = 'https://akkoedolitnajpkpaiad.supabase.co'
const DEFAULT_KEY = 'sb_publishable_yWI1ilTKjp4po6nl5XbBow_iOtX_Qbu'
const preview = import.meta.env.VITE_PREVIEW_MODE === 'true'
const url = preview ? undefined : (import.meta.env.VITE_SUPABASE_URL as string | undefined) || DEFAULT_URL
const key = preview ? undefined : (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || DEFAULT_KEY

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
export const supabaseUrl = url
export const supabaseKey = key
export const emailEnabled = !!supabase

export type Result = { error?: string }
const wrap = async (p: Promise<{ error: { message: string } | null }>): Promise<Result> => {
  const friendly = (m: string) => /failed to fetch|network/i.test(m) ? 'Couldn’t reach the server. Check your internet connection and try again.' : m
  try { const { error } = await p; return error ? { error: friendly(error.message) } : {} }
  catch (e) { return { error: friendly(e instanceof Error ? e.message : 'Something went wrong. Please try again.') } }
}

/** Creates the account; Supabase emails a 6-digit code. */
export async function signUp(email: string, password: string, name: string): Promise<Result> {
  if (!supabase) return {}
  try {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name, role: 'survivor' }, emailRedirectTo: window.location.origin + window.location.pathname } })
    if (error) return { error: /rate limit/i.test(error.message) ? 'Too many emails were sent in a short time. Please wait a while and try again.' : error.message }
    // Supabase hides whether an email is taken: it returns a user with no identities and sends no email.
    if (data.user && data.user.identities?.length === 0) return { error: 'This email already has an account. Please log in instead, or use Forgot password.' }
    return {}
  } catch (e) { return { error: e instanceof Error && /fetch|network/i.test(e.message) ? 'Couldn’t reach the server. Check your internet connection and try again.' : 'Something went wrong. Please try again.' } }
}

export const verifySignupCode = (email: string, token: string) =>
  supabase ? wrap(supabase.auth.verifyOtp({ email, token, type: 'signup' })) : Promise.resolve<Result>({})

export const resendSignupCode = (email: string) =>
  supabase ? wrap(supabase.auth.resend({ type: 'signup', email })) : Promise.resolve<Result>({})

export const signIn = (email: string, password: string) =>
  supabase ? wrap(supabase.auth.signInWithPassword({ email, password })) : Promise.resolve<Result>({})

/** Sends a password-reset code to the email. */
export const sendResetCode = (email: string) =>
  supabase ? wrap(supabase.auth.resetPasswordForEmail(email)) : Promise.resolve<Result>({})

export const verifyResetCode = (email: string, token: string) =>
  supabase ? wrap(supabase.auth.verifyOtp({ email, token, type: 'recovery' })) : Promise.resolve<Result>({})

export const updatePassword = (password: string) =>
  supabase ? wrap(supabase.auth.updateUser({ password })) : Promise.resolve<Result>({})
