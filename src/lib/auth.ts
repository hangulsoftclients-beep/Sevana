import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/*
 * Email codes are sent by Supabase Auth.
 * Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see .env.example).
 * Without them the app runs in preview mode: no email is sent and any
 * 6-digit code is accepted.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
export const emailEnabled = !!supabase

export type Result = { error?: string }
const wrap = async (p: Promise<{ error: { message: string } | null }>): Promise<Result> => {
  const friendly = (m: string) => /failed to fetch|network/i.test(m) ? 'Couldn’t reach the server. Check your internet connection and try again.' : m
  try { const { error } = await p; return error ? { error: friendly(error.message) } : {} }
  catch (e) { return { error: friendly(e instanceof Error ? e.message : 'Something went wrong. Please try again.') } }
}

/** Creates the account; Supabase emails a 6-digit code. */
export const signUp = (email: string, password: string, name: string) =>
  supabase ? wrap(supabase.auth.signUp({ email, password, options: { data: { name, role: 'survivor' } } })) : Promise.resolve<Result>({})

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
