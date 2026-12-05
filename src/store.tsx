import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { supabase } from './lib/auth'
import { pull, push } from './lib/sync'

/*
 * Local data layer for the Survivor role.
 * Everything is kept in localStorage so the preview works without a backend.
 * The shapes below are what the Supabase tables should mirror when the
 * database is connected (see README).
 */

export type Plan = 'foundation' | 'pathway' | 'bridge'

export type Profile = {
  firstName: string
  age: string
  city: string
  country: string
  pronouns: string
  race: string
  diagnoses: string[]
  noticed: string[]
  noticedOften: Record<string, 'often' | 'sometimes'>
  careTeamRoles: string[]
  medicines: Medicine[]
  substanceUse: 'none' | 'prefer-not' | ''
  living: string
  insuranceType: string
  insurancePlan: string
  coveredUnder: string
}

/** A medicine. Optional fields come from the Care › Medicine tab. */
export type Medicine = { name: string; dose: string; often: string; form: string; prescribedBy?: string; started?: string; stopped?: string; feels?: string }

export type CheckIn = {
  date: string // yyyy-mm-dd
  mood?: number
  sleep?: number
  energy?: number
  engagement?: number
  appetite?: number
  irritability?: number
  activity?: number
  calm?: number
  meaningful?: number
  medication?: 'taken' | 'partial' | 'none'
  medNote?: string
  meds?: string[]
  notable: string[]
  notableNote?: string
  quickNote?: string
  custom?: Record<string, string>
}

export type Goal = { id: string; title: string; detail: string; status: 'active' | 'inactive'; createdAt: string }
export type JournalEntry = { id: string; date: string; text: string; goals: Record<string, 'not-yet' | 'some' | 'done'> }
export type TimelineEvent = { id: string; kind: 'health' | 'life'; type: string; title: string; start: string; end?: string; ongoing?: boolean; details?: string }
export type CarePerson = { id: string; name: string; role: string; startDate: string; past?: boolean; endDate?: string }
/** `when` is a local date-time (yyyy-mm-ddThh:mm); older entries may hold display text. */
export type Appointment = { id: string; title: string; provider: string; when: string; location: string; notes: string; repeat?: string; cancelled?: boolean; outcome?: string }

/** One chat message. `chat` groups messages into conversations, `at` is an ISO time. */
export type SevaMsg = { from: 'me' | 'seva'; text: string; at?: string; chat?: string }

/** A peer's state as far as this user is concerned. */
export type PeerMsg = { from: 'me' | 'them'; text: string; at: string }
export type PeerState = { status: 'sent' | 'received' | 'connected' | 'notnow' | 'ended'; fromThem?: boolean; intro?: string; at: string; messages?: PeerMsg[] }
export type Community = { agreed: boolean; criteria: string[]; note: string; peers: Record<string, PeerState> }
/** Someone in the care circle. Contributors get a login (invited by email); members are listed only. */
export type CircleMember = { id: string; kind: 'contrib' | 'member'; name: string; rel: string; email?: string }

/** A summary made in Share, kept so it shows in Share › History. */
export type SharedSummary = { id: string; title: string; type: string; doctor: string; from: string; to: string; include: string[]; createdAt: string }

export type CustomItem = { name: string; type: 'yesno' | 'options'; options: string[] }
export type Prefs = {
  customItems: CustomItem[]
  notifications: { checkin: boolean; appt: boolean; circle: boolean; product: boolean }
  twoStep: boolean
}
export const defaultPrefs: Prefs = { customItems: [], notifications: { checkin: true, appt: true, circle: true, product: false }, twoStep: false }

export type State = {
  account: { name: string; email: string; password: string; verified: boolean } | null
  signedIn: boolean
  onboarded: boolean
  plan: Plan
  profile: Profile
  lifeChapters: Record<string, string>
  checkins: Record<string, CheckIn>
  goals: Goal[]
  journal: JournalEntry[]
  timeline: TimelineEvent[]
  careTeam: CarePerson[]
  appointments: Appointment[]
  sevaChat: SevaMsg[]
  /** The conversation open in Talk with Seva ('' until the first message of a new chat). */
  sevaChatId: string
  prefs: Prefs
  circle: CircleMember[]
  shares: SharedSummary[]
  community: Community
}

const emptyProfile: Profile = {
  firstName: '', age: '', city: '', country: '', pronouns: '', race: '',
  diagnoses: [], noticed: [], noticedOften: {}, careTeamRoles: [], medicines: [],
  substanceUse: '', living: '', insuranceType: '', insurancePlan: '', coveredUnder: '',
}

export const initialState: State = {
  account: null,
  signedIn: false,
  onboarded: false,
  plan: 'foundation',
  profile: emptyProfile,
  lifeChapters: {},
  checkins: {},
  goals: [],
  journal: [],
  timeline: [],
  careTeam: [],
  appointments: [],
  sevaChat: [],
  sevaChatId: '',
  prefs: defaultPrefs,
  circle: [],
  shares: [],
  community: { agreed: false, criteria: [], note: '', peers: {} },
}

const KEY = 'sevana.survivor.v1'

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) { const v = JSON.parse(raw); return { ...initialState, ...v, prefs: { ...defaultPrefs, ...(v.prefs ?? {}) } } }
  } catch { /* ignore */ }
  return initialState
}

type Ctx = { state: State; update: (fn: (s: State) => State) => void; reset: () => void }
const StoreCtx = createContext<Ctx | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(load)
  const synced = useRef(state)
  const skip = useRef(false)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage unavailable */ } }, [state])

  // Supabase: load this user's data after sign in, then write each change back.
  useEffect(() => {
    if (!supabase) return
    const load = async () => {
      const remote = await pull()
      if (!remote) return
      skip.current = true
      setState(s => ({ ...s, ...remote, signedIn: true }))
    }
    const { data } = supabase.auth.onAuthStateChange((event) => { if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') void load() })
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (skip.current) { skip.current = false; synced.current = state; return }
    if (synced.current !== state) { push(synced.current, state); synced.current = state }
  }, [state])
  return (
    <StoreCtx.Provider value={{ state, update: setState, reset: () => setState(initialState) }}>
      {children}
    </StoreCtx.Provider>
  )
}

export function useStore() {
  const ctx = useContext(StoreCtx)
  if (!ctx) throw new Error('useStore outside provider')
  return ctx
}

export const uid = () => crypto.randomUUID()
export const todayISO = () => toISO(new Date())
export function toISO(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export function fromISO(s: string) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export function longDate(s: string) {
  return fromISO(s).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}

/** Which features each plan opens, from the "Choose your plan" frame. */
export const planUnlocks: Record<Plan, string[]> = {
  foundation: [],
  pathway: ['goals', 'journal', 'insights', 'share', 'resources'],
  bridge: ['goals', 'journal', 'insights', 'share', 'resources', 'community', 'circle'],
}
export function isUnlocked(plan: Plan, feature: string) {
  return planUnlocks[plan].includes(feature)
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('') || 'AJ'
}

/** Check-ins in the last 7 days, used by the dashboard and insights. */
export function recentCheckins(state: State, days = 7) {
  const now = new Date()
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1))
  return Object.values(state.checkins).filter(c => fromISO(c.date) >= cutoff)
}
