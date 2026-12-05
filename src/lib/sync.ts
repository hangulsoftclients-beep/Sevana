import { supabase } from './auth'
import { defaultPrefs, type Appointment, type CarePerson, type CheckIn, type Goal, type JournalEntry, type State, type TimelineEvent } from '../store'

/*
 * Keeps the local store and Supabase in step.
 * - pull(): after sign in, reads every table for this user into the store.
 * - push(prev, next): after each change, writes only what changed.
 * Row level security makes sure each user can only reach their own rows.
 */

type Row = Record<string, unknown> & { id: string }

const tables = {
  goals: {
    to: (g: Goal): Row => ({ id: g.id, title: g.title, detail: g.detail, status: g.status }),
    from: (r: Row): Goal => ({ id: r.id, title: r.title as string, detail: r.detail as string, status: r.status as Goal['status'], createdAt: (r.created_at as string).slice(0, 10) }),
  },
  journal_entries: {
    to: (j: JournalEntry): Row => ({ id: j.id, date: j.date, body: j.text, goal_marks: j.goals }),
    from: (r: Row): JournalEntry => ({ id: r.id, date: r.date as string, text: r.body as string, goals: r.goal_marks as JournalEntry['goals'] }),
  },
  timeline_events: {
    to: (e: TimelineEvent): Row => ({ id: e.id, kind: e.kind, type: e.type, title: e.title, start_label: e.start, end_label: e.end ?? null, ongoing: !!e.ongoing, details: e.details ?? '' }),
    from: (r: Row): TimelineEvent => ({ id: r.id, kind: r.kind as TimelineEvent['kind'], type: r.type as string, title: r.title as string, start: r.start_label as string, end: (r.end_label as string) ?? undefined, ongoing: r.ongoing as boolean, details: r.details as string }),
  },
  care_team: {
    to: (p: CarePerson): Row => ({ id: p.id, name: p.name, role: p.role, start_date: p.startDate.slice(0, 10), past: !!p.past, end_date: p.endDate?.slice(0, 10) ?? null }),
    from: (r: Row): CarePerson => ({ id: r.id, name: r.name as string, role: r.role as string, startDate: (r.start_date as string) ?? new Date().toISOString(), past: r.past as boolean, endDate: (r.end_date as string | null) ?? undefined }),
  },
  appointments: {
    to: (a: Appointment): Row => ({ id: a.id, title: a.title, provider: a.provider, location: a.location, notes: `${a.when}${a.notes ? `\n${a.notes}` : ''}`, meta: { repeat: a.repeat, cancelled: a.cancelled, outcome: a.outcome } }),
    from: (r: Row): Appointment => {
      const [when, ...rest] = String(r.notes ?? '').split('\n')
      const meta = (r.meta ?? {}) as Pick<Appointment, 'repeat' | 'cancelled' | 'outcome'>
      return { id: r.id, title: r.title as string, provider: r.provider as string, location: r.location as string, when: when ?? '', notes: rest.join('\n'), ...meta }
    },
  },
} as const

const keyOf = { goals: 'goals', journal_entries: 'journal', timeline_events: 'timeline', care_team: 'careTeam', appointments: 'appointments' } as const

export async function pull(): Promise<Partial<State> | null> {
  if (!supabase) return null
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const [profile, checkins, chat, ...lists] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('checkins').select('*'),
    supabase.from('seva_messages').select('sender, body, created_at, chat_id').order('created_at', { ascending: false }).limit(500),
    ...Object.keys(tables).map(t => supabase!.from(t).select('*').order('created_at')),
  ])
  const out: Partial<State> = {}
  if (profile.data) {
    const p = profile.data
    out.plan = p.plan
    out.onboarded = p.onboarded
    out.lifeChapters = p.life_chapters ?? {}
    const { prefs, circle, shares, community, ...details } = (p.details ?? {}) as Record<string, unknown>
    if (Object.keys(details).length) out.profile = details as unknown as State['profile']
    out.prefs = { ...defaultPrefs, ...((prefs as Partial<State['prefs']>) ?? {}) }
    if (Array.isArray(circle)) out.circle = circle as State['circle']
    if (Array.isArray(shares)) out.shares = shares as State['shares']
    if (community && typeof community === 'object') out.community = community as State['community']
  }
  if (chat.data) out.sevaChat = chat.data.reverse().map(m => ({ from: m.sender === 'me' ? 'me' : 'seva', text: m.body as string, at: m.created_at as string, chat: (m.chat_id as string | null) ?? undefined }))
  out.checkins = Object.fromEntries((checkins.data ?? []).map(r => [r.date, { ...(r.data as CheckIn), date: r.date }]))
  Object.keys(tables).forEach((t, i) => {
    const name = t as keyof typeof tables
    ;(out as Record<string, unknown>)[keyOf[name]] = (lists[i]!.data ?? []).map(r => tables[name].from(r as Row))
  })
  return out
}

let queue = Promise.resolve()
let failedFrom: State | null = null // oldest state not yet written, if a write failed

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'error'
export let lastSyncError = ''
const listeners = new Set<(s: SyncStatus) => void>()
export function onSyncStatus(fn: (s: SyncStatus) => void) { listeners.add(fn); return () => { listeners.delete(fn) } }
const emit = (s: SyncStatus) => listeners.forEach(fn => fn(s))

export function push(prev: State, next: State) {
  if (!supabase || !next.signedIn) return
  const from = failedFrom ?? prev
  emit('saving')
  queue = queue.then(async () => {
    try { await write(from, next); failedFrom = null; lastSyncError = ''; emit('saved') }
    catch (e) {
      failedFrom = from
      lastSyncError = describe(e)
      emit('error')
      console.error('[sevana] sync failed, will retry with the next change', e)
    }
  })
}

function describe(e: unknown): string {
  if (e && typeof e === 'object') {
    const o = e as { where?: string; message?: string; code?: string; details?: string; hint?: string }
    return [o.where, o.code, o.message, o.details, o.hint].filter(Boolean).join(' · ')
  }
  return String(e)
}

/** Throws if Supabase returned an error, so a failed write is retried instead of lost. */
function ok<T extends { error: unknown }>(r: T, where: string): T {
  if (r.error) throw Object.assign({}, r.error as object, { where })
  return r
}

async function write(prev: State, next: State) {
  const sb = supabase!
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return

  const errors: unknown[] = []
  const step = async (fn: () => Promise<unknown>) => { try { await fn() } catch (e) { errors.push(e) } }

  if (prev.profile !== next.profile || prev.plan !== next.plan || prev.onboarded !== next.onboarded || prev.lifeChapters !== next.lifeChapters || prev.prefs !== next.prefs || prev.circle !== next.circle || prev.shares !== next.shares || prev.community !== next.community || prev.account?.name !== next.account?.name) {
    await step(async () => ok(await sb.from('profiles').update({ name: next.account?.name ?? '', plan: next.plan, onboarded: next.onboarded, details: { ...next.profile, prefs: next.prefs, circle: next.circle, shares: next.shares, community: next.community }, life_chapters: next.lifeChapters }).eq('id', user.id), 'profiles'))
  }

  if (prev.checkins !== next.checkins) {
    const changed = Object.values(next.checkins).filter(c => prev.checkins[c.date] !== c)
    if (changed.length) await step(async () => ok(await sb.from('checkins').upsert(changed.map(c => ({ user_id: user.id, date: c.date, data: c })), { onConflict: 'user_id,date' }), 'checkins'))
  }

  for (const t of Object.keys(tables) as (keyof typeof tables)[]) {
    const k = keyOf[t]
    const a = prev[k] as { id: string }[], b = next[k] as { id: string }[]
    if (a === b) continue
    const before = new Map(a.map(x => [x.id, x]))
    const after = new Set(b.map(x => x.id))
    const upserts = b.filter(x => before.get(x.id) !== x).map(x => ({ ...(tables[t].to as (v: unknown) => Row)(x), user_id: user.id }))
    const removed = a.filter(x => !after.has(x.id)).map(x => x.id)
    if (upserts.length) await step(async () => ok(await sb.from(t).upsert(upserts), t))
    if (removed.length) await step(async () => ok(await sb.from(t).delete().in('id', removed), t))
  }

  if (next.sevaChat.length > prev.sevaChat.length) {
    await step(async () => ok(await sb.from('seva_messages').insert(next.sevaChat.slice(prev.sevaChat.length).map(m => ({ user_id: user.id, sender: m.from, body: m.text, chat_id: m.chat ?? null, ...(m.at ? { created_at: m.at } : {}) }))), 'seva_messages'))
  }
  if (errors.length) throw errors[0]
}
