import { useNavigate } from 'react-router-dom'
import {
  Sparkles, CalendarDays, ArrowRight, Smile, Bed, Pill, Zap, Utensils, Frown, SlidersHorizontal, Footprints, Target,
  UserPlus, ChartColumn, Share2, Users, NotebookPen, Lock,
} from 'lucide-react'
import type { ReactNode } from 'react'
import seva from '../assets/illustrations/seva.png'
import { PageHead } from '../components/Layout'
import { isUnlocked, longDate, recentCheckins, todayISO, useStore } from '../store'

const observe: [ReactNode, string][] = [
  [<Smile size={13} />, 'Mood & affect'], [<Bed size={13} />, 'Sleep'], [<Pill size={13} />, 'Medication'], [<Zap size={13} />, 'Energy'],
  [<Utensils size={13} />, 'Food'], [<Frown size={13} />, 'Anger'], [<SlidersHorizontal size={13} />, 'Regulation'], [<Footprints size={13} />, 'Activity'], [<Target size={13} />, 'Purpose'],
]

function FeatureCard({ icon, title, text, feature, cta, to, plan }: { icon: ReactNode; title: string; text: string; feature: string; cta: string; to: string; plan: 'Pathway' | 'Bridge' }) {
  const { state } = useStore()
  const nav = useNavigate()
  const open = isUnlocked(state.plan, feature)
  return (
    <div className="card stack" style={{ padding: 18, minHeight: 210 }}>
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <span className="icon-tile">{icon}</span>
        {!open && <span className="badge badge-gold"><Lock size={9} />{plan}</span>}
      </div>
      <div className="h-md" style={{ marginTop: 10, fontWeight: 600 }}>{title}</div>
      <p className="muted" style={{ fontSize: 13, flex: 1 }}>{text}</p>
      <div style={{ marginTop: 14 }}>
        {open
          ? <button className="btn btn-primary btn-sm" onClick={() => nav(to)}>Open {title.toLowerCase()} <ArrowRight size={13} /></button>
          : <button className="btn btn-primary btn-sm" onClick={() => nav('/app/settings?tab=plans')}><Lock size={13} />{cta}</button>}
      </div>
    </div>
  )
}

function SevaCard({ firstDay }: { firstDay: boolean }) {
  const nav = useNavigate()
  if (firstDay) {
    return (
      <div className="card stack" style={{ alignItems: 'center', textAlign: 'center', gap: 8, padding: 18 }}>
        <img src={seva} alt="Seva" width={104} className="blend" style={{ borderRadius: 999 }} />
        <div className="h-lg">Hi I’m Seva</div>
        <p className="muted" style={{ fontSize: 12, lineHeight: 1.7 }}>I’m here to help you get the most out of Sēvana. I can help you use the app, review tracked information, spot patterns, and prepare for doctor visits, but I can’t diagnose or provide therapy.</p>
        <button className="btn btn-primary btn-block" style={{ marginTop: 6 }} onClick={() => nav('/app/seva')}>watch how Seva can help you</button>
      </div>
    )
  }
  return (
    <div className="stack" style={{ background: 'rgba(255,255,255,.75)', borderRadius: 16, padding: 14, gap: 10, alignItems: 'center' }}>
      <img src={seva} alt="Seva" width={100} className="blend" style={{ borderRadius: 999 }} />
      <div className="card" style={{ textAlign: 'center', width: '100%', fontSize: 12 }}>
        <div style={{ fontWeight: 500 }}>Hi I’m Seva</div>
        <div>Want to go through your week, or talk to seva?</div>
      </div>
      <button className="btn btn-primary btn-sm btn-block" onClick={() => nav('/app/seva?prompt=week')}>Reflect on my week</button>
      <button className="btn btn-outline btn-sm btn-block" onClick={() => nav('/app/seva')}>Talk with seva</button>
    </div>
  )
}

export default function Home() {
  const { state } = useStore()
  const nav = useNavigate()
  const name = state.profile.firstName || state.account?.name.split(' ')[0] || 'Alex'
  const all = Object.values(state.checkins)
  const week = recentCheckins(state)
  const firstDay = all.length === 0
  const checkedToday = !!state.checkins[todayISO()]
  const avg = (k: 'mood' | 'sleep') => {
    const v = week.map(c => c[k]).filter((x): x is number => typeof x === 'number')
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
  }
  const mood = avg('mood'); const sleep = avg('sleep')
  const heavier = mood !== null && mood < 3
  const nextAppt = state.appointments[0]

  return (
    <>
      {firstDay ? (
        <PageHead big title={`Hi, ${name}. Welcome. Start with a quick check-in.`} sub="This is your space, the more you interact the better Seva can support you." />
      ) : (
        <PageHead big title={`Hi, ${name}.`} sub={checkedToday ? 'You’ve checked in today. Like a lotus, growth happens quietly.' : 'Take two minutes to check in today. No rush.'} />
      )}

      {state.plan === 'foundation' && firstDay && (
        <div className="between" style={{ background: 'var(--gold-50)', borderRadius: 14, padding: '12px 16px' }}>
          <div className="small"><b style={{ fontWeight: 600 }}>You’re on Foundation.</b> Pathway adds Insights, Goals, Journal, Share, Community, Resources and your Care circle.</div>
          <button className="btn btn-primary btn-sm" onClick={() => nav('/app/settings?tab=plans')}>See plans</button>
        </div>
      )}

      {firstDay ? (
        <div className="rg" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr)', gap: 16 }}>
          <div className="card rg" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 24, padding: 22 }}>
            <div className="stack" style={{ gap: 14 }}>
              <span className="badge badge-gray" style={{ alignSelf: 'flex-start', height: 28, padding: '0 14px', fontSize: 11, letterSpacing: '.03em' }}><Sparkles size={12} />START HERE</span>
              <div className="h-lg">Daily Check-in</div>
              <p className="small muted">Open Check-in, pick a date here and add a short entry. You can also fill in a past day you missed.</p>
              <div className="card-muted row" style={{ gap: 12, padding: 14 }}>
                <span className="icon-tile" style={{ width: 30, height: 30 }}><CalendarDays size={14} /></span>
                <div><div className="tiny muted">Today</div><div className="small" style={{ fontWeight: 500 }}>{new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</div></div>
              </div>
              <button className="btn btn-primary" style={{ alignSelf: 'flex-start', marginTop: 'auto' }} onClick={() => nav('/app/check-in')}>Daily check-in <ArrowRight size={14} /></button>
            </div>
            <div className="stack" style={{ background: 'linear-gradient(180deg, #9fc7b8 0%, #9fc7b8 62%, #f4f7f6 62%)', borderRadius: 16, padding: 14, gap: 12 }}>
              <div style={{ color: '#fff', fontWeight: 500 }}>What you can observe</div>
              <div className="row wrap" style={{ gap: 6 }}>
                {observe.map(([ic, l]) => <span key={l} className="chip" style={{ height: 26, fontSize: 11, color: 'var(--forest)' }}>{ic}{l}</span>)}
              </div>
              <button className="btn btn-outline btn-block" style={{ marginTop: 'auto' }} onClick={() => nav('/app/check-in')}>Choose what to track <ArrowRight size={14} /></button>
            </div>
          </div>
          <SevaCard firstDay />
        </div>
      ) : (
        <>
          <div className="rg" style={{ background: 'linear-gradient(180deg, #a8cdbf 0%, #dfede7 100%)', borderRadius: 18, padding: 14, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 290px', gap: 18 }}>
            <div className="stack" style={{ padding: 4, gap: 6 }}>
              <h2 style={{ fontSize: 30, fontWeight: 600 }}>{heavier ? 'This week has felt heavier. That’s okay.' : 'You’re finding your rhythm.'}</h2>
              <p style={{ fontSize: 15 }}>You still showed up {week.length} {week.length === 1 ? 'time' : 'times'}. You don’t have to fix anything today.<br />One small thing is enough.</p>
              <div className="grid-3" style={{ marginTop: 18, gap: 20 }}>
                <div className="card stack" style={{ minHeight: 180 }}>
                  <div className="small" style={{ fontWeight: 500 }}>Reminder</div>
                  <div className="small" style={{ marginTop: 8 }}>{nextAppt ? <><b style={{ fontWeight: 600 }}>{nextAppt.title}</b><br />{nextAppt.when}<br />{nextAppt.provider}</> : <><b style={{ fontWeight: 600 }}>No appointments yet</b><br />Add one from Care.</>}</div>
                  <button className="btn btn-primary btn-sm" style={{ marginTop: 'auto' }} onClick={() => nav(nextAppt ? '/app/share' : '/app/care')}>{nextAppt && !isUnlocked(state.plan, 'share') && <Lock size={12} />}{nextAppt ? 'Prepare summary' : 'Add appointment'}</button>
                </div>
                <div className="card stack">
                  <div className="small" style={{ fontWeight: 500 }}>Summary</div>
                  <div className="small muted">{week.length} of 7 check-ins{mood !== null && ` · mood ${mood < 3 ? 'a little lower' : 'steady'}`}{sleep !== null && ` · sleep about ${sleep.toFixed(1)} h`}</div>
                </div>
                <div className="card stack">
                  <div className="small" style={{ fontWeight: 500 }}>Guidance</div>
                  <div className="small muted">Try a short walk, or message someone in your circle. If it feels like too much, help is one tap away.</div>
                  <button className="btn btn-outline btn-sm btn-block" style={{ marginTop: 'auto' }} onClick={() => nav('/app/resources')}>Get help now</button>
                </div>
              </div>
            </div>
            <SevaCard firstDay={false} />
          </div>
          <div className="card between" style={{ padding: '10px 16px' }}>
            <div className="row" style={{ gap: 14 }}>
              <div className="row" style={{ gap: 5 }}>
                {Array.from({ length: 7 }).map((_, i) => <span key={i} style={{ width: 11, height: 11, borderRadius: 99, background: i < week.length ? 'var(--sage)' : '#e4e6e5' }} />)}
              </div>
              <span className="small">{week.length >= 7
                ? <><b style={{ fontWeight: 600 }}>7 of 7 check-ins.</b> Your first pattern is ready.</>
                : <><b style={{ fontWeight: 600 }}>{7 - week.length} more check-ins</b> to see your first pattern. No rush.</>}</span>
            </div>
            {week.length >= 7
              ? <button className="btn btn-primary btn-sm" onClick={() => nav('/app/insights')}><Lock size={12} />Unlock your first pattern</button>
              : <button className="btn btn-primary btn-sm" onClick={() => nav('/app/check-in')}>Check in today</button>}
          </div>
        </>
      )}

      <div className="rg" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr)', gap: 16 }}>
        <div className="card stack" style={{ padding: 18, gap: 12 }}>
          <div><div className="h-md" style={{ fontWeight: 600 }}>Health timeline</div><div className="tiny muted">Keep track of your prescribed medications, record when you take them.</div></div>
          <div style={{ background: 'var(--gold-50)', borderRadius: 14, padding: 16 }}>
            <p style={{ fontSize: 13 }}>{state.timeline.length
              ? `You have ${state.timeline.length} moment${state.timeline.length > 1 ? 's' : ''} on your timeline. Keep adding health events, treatments, and medication changes.`
              : 'Keep track of important health events, treatments, medication changes, and Timelines. Build a clear record of your journey over time.'}</p>
            <button className="btn btn-outline btn-sm" style={{ marginTop: 20 }} onClick={() => nav('/app/timeline')}>{state.timeline.length ? 'Open timeline' : 'Add timeline'} <ArrowRight size={14} /></button>
          </div>
        </div>
        <FeatureCard icon={<UserPlus size={18} />} title="Care circle" feature="circle" plan="Pathway" to="/app/care" cta="Invite your circle"
          text="You don’t have to do this alone. Invite family or friends to add what they notice." />
      </div>

      <div className="grid-3" style={{ gap: 16 }}>
        <FeatureCard icon={<ChartColumn size={18} />} title="Insights" feature="insights" plan="Pathway" to="/app/insights" cta="Unlock insight"
          text="See how sleep, activity and mood move together. After 7 check-ins, your first pattern appears here." />
        <FeatureCard icon={<Share2 size={18} />} title="Share" feature="share" plan="Pathway" to="/app/share" cta="Unlock share"
          text="Bring a clear summary to your next appointment, and choose exactly what’s included." />
        <FeatureCard icon={<Users size={18} />} title="Community" feature="community" plan="Pathway" to="/app/community" cta="Unlock community"
          text="Meet people who understand, in private, hosted groups. Go at your own pace." />
      </div>
      <div className="grid-2" style={{ gap: 16 }}>
        <FeatureCard icon={<NotebookPen size={18} />} title="Journal" feature="journal" plan="Pathway" to="/app/journal" cta="Unlock journal"
          text="Two minutes of writing, or a voice note, can lighten a heavy day. Your daily prompt is waiting." />
        <FeatureCard icon={<Target size={18} />} title="Goals" feature="goals" plan="Pathway" to="/app/goals" cta="Unlock goals"
          text="Small goals make progress easier to see. Set a few and watch them grow, one day at a time." />
      </div>
      <div className="tiny muted" style={{ textAlign: 'center' }}>{!firstDay && `Last check-in: ${longDate(all.map(c => c.date).sort().at(-1)!)}`}</div>
    </>
  )
}
