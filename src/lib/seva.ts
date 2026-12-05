import { isUnlocked, recentCheckins, toISO, type State } from '../store'
import { supabase } from './auth'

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

/** Page-aware suggestions shown in the Seva bubble. */
export function pageTips(path: string, state: State): { title: string; tips: Tip[] } {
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

/**
 * Ask Seva. Uses the `seva-chat` Supabase Edge Function (real AI) when it is deployed,
 * and falls back to scripted replies otherwise.
 */
export async function askSeva(history: ChatMsg[], page: string, state: State): Promise<string> {
  const last = history[history.length - 1]?.text ?? ''
  if (CRISIS.test(last)) return CRISIS_REPLY
  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('seva-chat', {
        body: { messages: history.slice(-20), page },
      })
      if (!error && data && typeof data.reply === 'string' && data.reply.trim()) return data.reply.trim()
    } catch { /* fall through */ }
  }
  return scriptedReply(last, state)
}
