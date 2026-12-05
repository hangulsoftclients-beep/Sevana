import { isUnlocked, recentCheckins, toISO, type State } from '../store'
import { supabase, supabaseKey, supabaseUrl } from './auth'

export type ChatMsg = { from: 'me' | 'seva'; text: string }
export type Tip = { text: string; to?: string; ask?: string }

const CRISIS = /(suicid|kill myself|end it all|end my life|hurt myself|self.?harm|want to die)/i
export const CRISIS_REPLY =
  'I’m really glad you told me. You deserve support from a person right now. Please call or text 988 (US), or your local emergency number if you’re in danger. You can also open Resources for more help lines.'

/** Scripted replies used when the AI backend is not set up or not reachable. */
export function scriptedReply(text: string, state: State): string {
  const t = text.toLowerCase()
  const weekCount = recentCheckins(state).length
  if (CRISIS.test(t)) return CRISIS_REPLY
  if (t.includes('week')) return `You checked in ${weekCount} ${weekCount === 1 ? 'time' : 'times'} this week. What stood out to you most, a hard moment or a lighter one?`
  if (/(sleep|slept|tired|insomnia)/.test(t)) return 'Sleep has been on your mind. What does a typical night look like lately? One small step could be noting your sleep hours in today’s check-in.'
  if (/(anxious|anxiety|worried|panic|on edge)/.test(t)) return 'That sounds like a lot to carry. When the worry shows up, where do you notice it first? If it helps, you could try three slow breaths before we keep talking. Only if you want to.'
  if (/(doctor|appointment|visit)/.test(t)) return 'Let’s get you ready. What’s the one thing you most want your doctor to understand? I can help you turn your check-ins into a short summary.'
  if (/(goal)/.test(t)) return 'Small goals work best. What is one thing that would make tomorrow a little easier? We can write it as a goal together.'
  return 'Thank you for sharing that. What feels most important about it to you right now? If you’d like, one small next step could be writing it in today’s check-in.'
}

// Check-in scales are stored 1-based (1 = first option).
const MOOD = ['', 'very low', 'low', 'steady', 'elevated', 'very elevated']
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

/**
 * Suggestions built from what the person has entered: check-ins, notes, goals, journal,
 * appointments and what they last told Seva. Most relevant first.
 */
export function dataInsights(state: State): Tip[] {
  const out: Tip[] = []
  const days = Object.values(state.checkins).sort((a, b) => a.date.localeCompare(b.date))
  const today = toISO(new Date())
  const last = days[days.length - 1]
  const recent = days.slice(-7)

  // What they last said to Seva.
  const lastSaid = [...state.sevaChat].reverse().find(m => m.from === 'me')?.text.toLowerCase() ?? ''
  if (/(sleep|slept|tired|insomnia)/.test(lastSaid)) out.push({ text: 'You mentioned sleep earlier. How was last night?', ask: 'Last night my sleep was…' })
  else if (/(anxious|anxiety|worried|panic|stress)/.test(lastSaid)) out.push({ text: 'You told me you were feeling anxious. How are you holding up now?', ask: 'Right now I feel…' })
  else if (/(doctor|appointment)/.test(lastSaid)) out.push({ text: 'Still preparing for your doctor visit? I can help you list what to say.', ask: 'Help me prepare for my doctor visit.' })

  if (last) {
    const when = last.date === today ? 'today' : 'in your last check-in'
    if (last.mood !== undefined && last.mood <= 2) out.push({ text: `Your mood was ${MOOD[last.mood]} ${when}. Do you want to talk about it?`, ask: `My mood has been ${MOOD[last.mood]}. Can we talk?` })
    if (last.mood !== undefined && last.mood >= 4) out.push({ text: `You logged your mood as ${MOOD[last.mood]} ${when}. Worth noting how sleep and energy feel too.`, to: '/app/check-in' })
    if (last.sleep !== undefined && last.sleep < 6) out.push({ text: `You slept about ${last.sleep} hours ${when === 'today' ? 'last night' : 'that night'}. Want a few ideas for a calmer evening?`, ask: 'I have not been sleeping well. Any small ideas?' })
    if (last.calm !== undefined && last.calm <= 2) out.push({ text: 'You noted feeling anxious. A slow breathing minute can help, only if you want to try.', ask: 'Can you guide me through a short breathing exercise?' })
    if (last.medication === 'none' || last.medication === 'partial') out.push({ text: 'Medicine was missed or partial. If something is making it hard, it may help to note it for your care team.', to: '/app/care' })
    if (last.notable.length) out.push({ text: `You marked “${last.notable[0]}” as notable. Want to add it to your timeline?`, to: '/app/timeline' })
    if (last.quickNote) out.push({ text: `You wrote: “${last.quickNote.slice(0, 60)}${last.quickNote.length > 60 ? '…' : ''}”. Want to talk it through?`, ask: `About my note: ${last.quickNote}` })
  }
  if (recent.length >= 4) {
    const sleeps = recent.map(c => c.sleep).filter((x): x is number => x !== undefined)
    if (sleeps.length >= 4 && avg(sleeps) < 6) out.push({ text: `Your sleep averaged ${avg(sleeps).toFixed(1)} hours over your last ${sleeps.length} check-ins.`, ask: 'What patterns do you see in my sleep?' })
    const moods = recent.map(c => c.mood).filter((x): x is number => x !== undefined)
    if (moods.length >= 4) {
      const half = Math.floor(moods.length / 2)
      const diff = avg(moods.slice(half)) - avg(moods.slice(0, half))
      if (diff <= -0.75) out.push({ text: 'Your mood has been trending lower over the last few days. I’m here if you want to talk.', ask: 'My mood has been lower lately.' })
      if (diff >= 0.75) out.push({ text: 'Your mood has been lifting over the last few days. What has been helping?', ask: 'Something that helped me lately is…' })
    }
  }
  if (!state.checkins[today]) out.push({ text: 'You haven’t checked in today. It takes about a minute.', to: '/app/check-in' })

  const active = state.goals.filter(g => g.status === 'active')
  const lastJournal = [...state.journal].sort((a, b) => b.date.localeCompare(a.date))[0]
  if (lastJournal) {
    const done = active.filter(g => lastJournal.goals?.[g.id] === 'done')
    if (done[0]) out.push({ text: `You marked “${done[0].title}” as done in your journal. That’s worth celebrating.` })
  }
  if (active[0] && isUnlocked(state.plan, 'goals')) out.push({ text: `How is “${active[0].title}” going this week?`, ask: `Let's talk about my goal: ${active[0].title}` })

  const appt = state.appointments.find(a => { const t = Date.parse(a.when); return !isNaN(t) && t > Date.now() && t - Date.now() < 7 * 864e5 })
  if (appt) out.push({ text: `You have “${appt.title}” coming up. Want help preparing?`, ask: `Help me prepare for ${appt.title}.` })
  return out
}

/** Page-aware suggestions shown in the Seva bubble, led by what the person has entered. */
export function pageTips(path: string, state: State): { title: string; tips: Tip[] } {
  const base = basePageTips(path, state)
  const p = path.replace(/\/$/, '')
  const insights = p.startsWith('/onboarding') ? [] : dataInsights(state).filter(t => !(t.to && p === t.to.split('?')[0]))
  const seen = new Set<string>()
  const tips = [...insights.slice(0, 2), ...base.tips].filter(t => !seen.has(t.text) && seen.add(t.text)).slice(0, 4)
  return { title: base.title, tips }
}

function basePageTips(path: string, state: State): { title: string; tips: Tip[] } {
  const name = state.profile.firstName || state.account?.name?.split(' ')[0] || 'there'
  const today = toISO(new Date())
  const checkedToday = !!state.checkins[today]
  const week = recentCheckins(state).length
  const activeGoals = state.goals.filter(g => g.status === 'active')
  const p = path.replace(/\/$/, '')

  if (p.startsWith('/onboarding/plan')) return { title: 'Picking a plan', tips: [
    { text: 'Not sure yet? Foundation is free, and you can upgrade any time in Settings.' },
    { text: 'Pathway adds Goals, Journal and Insights if you want to track patterns.' },
  ] }
  if (p.startsWith('/onboarding')) return { title: 'Setting up', tips: [
    { text: 'Share only what feels comfortable. You can skip anything and edit it later in Profile.' },
    { text: 'Everything you enter is private to you unless you choose to share it.' },
  ] }
  if (p === '/app') return { title: `Hi ${name}`, tips: [
    checkedToday
      ? { text: 'You already checked in today. Nice work. Want to reflect on how the day went?', ask: 'Can we reflect on my day?' }
      : { text: 'You haven’t checked in today. It takes about a minute.', to: '/app/check-in' },
    week >= 3
      ? { text: `You checked in ${week} times this week. Want a quick look back?`, ask: 'Can we reflect on my week?' }
      : { text: 'A few check-ins this week will help me spot patterns for you.' },
  ] }
  if (p.startsWith('/app/check-in')) return { title: 'Daily check-in', tips: [
    { text: 'Go with your first answer. There are no right or wrong ratings.' },
    { text: 'Something notable happened? Add it under Notable so you remember it later.' },
    { text: 'Missed a day? Pick the date in the calendar and fill it in.' },
  ] }
  if (p.startsWith('/app/goals')) return { title: 'Goals', tips: isUnlocked(state.plan, 'goals') ? [
    activeGoals.length === 0
      ? { text: 'Start with one small goal, like a ten minute walk.', ask: 'Help me pick one small goal.' }
      : { text: `You have ${activeGoals.length} active ${activeGoals.length === 1 ? 'goal' : 'goals'}. Want to check how they’re going?`, ask: 'How are my goals going?' },
    { text: 'Keep goals small and about you, not about other people.' },
  ] : [{ text: 'Goals come with the Pathway plan. You can upgrade in Settings.', to: '/app/settings?tab=plans' }] }
  if (p.startsWith('/app/journal')) return { title: 'Journal', tips: [
    { text: 'Stuck? Try: “Today I noticed…”', ask: 'Give me a journal prompt.' },
    { text: 'Short entries count. One sentence is enough.' },
  ] }
  if (p.startsWith('/app/insights')) return { title: 'Insights', tips: [
    week < 7 ? { text: 'After 7 check-ins, your first patterns appear here.', to: '/app/check-in' }
      : { text: 'Want me to explain what your chart shows?', ask: 'What patterns do you see in my check-ins?' },
  ] }
  if (p.startsWith('/app/timeline')) return { title: 'Timeline', tips: [
    { text: 'Add big moments like a new medicine, a move or a hospital stay. They help your doctor see the whole picture.' },
  ] }
  if (p.startsWith('/app/care')) return { title: 'Care', tips: [
    { text: 'Have an appointment coming up? I can help you prepare what to say.', ask: 'Help me prepare for my doctor visit.' },
  ] }
  if (p.startsWith('/app/share')) return { title: 'Share', tips: [
    { text: 'Choose only what you want to include. You stay in control.' },
  ] }
  if (p.startsWith('/app/community')) return { title: 'Community', tips: [
    { text: 'Groups are hosted and private. You can read first before posting.' },
  ] }
  if (p.startsWith('/app/resources')) return { title: 'Resources', tips: [
    { text: 'In crisis? Call or text 988 (US), or your local emergency number.' },
  ] }
  if (p.startsWith('/app/profile')) return { title: 'Profile', tips: [
    { text: 'Keeping your details up to date helps me give better suggestions.' },
  ] }
  if (p.startsWith('/app/settings')) return { title: 'Settings', tips: [
    { text: 'You can change your plan, password and notifications here.' },
  ] }
  return { title: 'Seva', tips: [{ text: 'How are you feeling right now?', ask: 'I want to talk about how I feel.' }] }
}

/** Seva's replies are shown as plain text, so drop markdown marks like **bold**. */
const plain = (t: string) => t.replace(/\*\*|__|`/g, '')

/**
 * Ask Seva. Uses the `seva-chat` Supabase Edge Function (real AI) when it is deployed,
 * and falls back to scripted replies otherwise. The reply streams in: `onText` gets the
 * text so far each time more arrives, so the chat can show it while Seva is still writing.
 */
export async function askSeva(history: ChatMsg[], page: string, state: State, onText?: (soFar: string) => void): Promise<string> {
  const last = history[history.length - 1]?.text ?? ''
  if (CRISIS.test(last)) return CRISIS_REPLY
  if (supabase && supabaseUrl && supabaseKey) {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (session) {
        const res = await fetch(`${supabaseUrl}/functions/v1/seva-chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: supabaseKey, Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ messages: history.slice(-12), page, stream: true }),
        })
        if (res.ok && res.body) {
          const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
          let text = ''
          for (;;) {
            const { value, done } = await reader.read()
            if (done) break
            text += value
            onText?.(plain(text))
          }
          if (text.trim()) return plain(text).trim()
        }
      }
    } catch { /* fall through */ }
  }
  return scriptedReply(last, state)
}
