import { useNavigate } from 'react-router-dom'
import seva from '../assets/illustrations/seva.png'
import sevaEllipse from '../assets/illustrations/seva-ellipse.svg'
import softWave from '../assets/illustrations/soft-wave.svg'
import icLockWhite from '../assets/icons/lock-white.svg'
import icLockBadge from '../assets/icons/lock-badge.svg'
import icArrow from '../assets/icons/arrow-right.svg'
import icArrowWhite from '../assets/icons/arrow-right-white.svg'
import icArrowGrey from '../assets/icons/arrow-right-grey.svg'
import icUserAdd from '../assets/icons/user-add.svg'
import icChart from '../assets/icons/bar-chart-24.svg'
import icShare from '../assets/icons/share-24.svg'
import icPeople from '../assets/icons/people-24.svg'
import icJournal from '../assets/icons/journal-24.svg'
import icGoals from '../assets/icons/goals-24.svg'
import icStars from '../assets/icons/stars.svg'
import icCalendar from '../assets/icons/calendar.svg'
import icSmile from '../assets/icons/smile.svg'
import icBed from '../assets/icons/bed.svg'
import icPill from '../assets/icons/pill.svg'
import icZap from '../assets/icons/zap.svg'
import icFood from '../assets/icons/utensils.svg'
import icAngry from '../assets/icons/angry.svg'
import icSliders from '../assets/icons/sliders.svg'
import icActivity from '../assets/icons/activity.svg'
import icTarget from '../assets/icons/target-sage.svg'
import { PageHead } from '../components/Layout'
import { isUnlocked, longDate, recentCheckins, todayISO, useStore } from '../store'

/* Home (Figma: Section 17 — "Dashboard First Day Login" 3075:333117 and "Dashboard 7 Day login" 3093:334215) */

const observe: [string, string][] = [
  [icSmile, 'Mood & affect'], [icBed, 'Sleep'], [icPill, 'Medication'], [icZap, 'Energy'], [icFood, 'Food'],
  [icAngry, 'Anger'], [icSliders, 'Regulation'], [icActivity, 'Activity'], [icTarget, 'Purpose'],
]

function SevaArt({ size }: { size: number }) {
  return (
    <div className="seva-art" style={{ width: size, height: size * 1.02 }}>
      <img src={sevaEllipse} alt="" className="seva-art-bg" />
      <img src={seva} alt="Seva" className="seva-art-img" />
    </div>
  )
}

function LockedBtn({ children, onClick, open }: { children: string; onClick: () => void; open: boolean }) {
  return (
    <button className="hm-btn" onClick={onClick}>
      {!open && <img src={icLockWhite} alt="" width={16} height={16} />}{children}
    </button>
  )
}

function FeatureCard({ icon, title, text, feature, cta, to, plan }: { icon: string; title: string; text: string; feature: string; cta: string; to: string; plan: 'Pathway' | 'Bridge' }) {
  const { state } = useStore()
  const nav = useNavigate()
  const open = isUnlocked(state.plan, feature)
  return (
    <div className="hm-feature">
      <div className="between" style={{ width: '100%' }}>
        <span className="hm-tile"><img src={icon} alt="" width={24} height={24} /></span>
        {!open && <span className="hm-plan"><img src={icLockBadge} alt="" width={11} height={11} />{plan}</span>}
      </div>
      <div className="hm-feature-title">{title}</div>
      <p className="hm-feature-text">{text}</p>
      <div className="hm-feature-foot">
        <LockedBtn open={open} onClick={() => nav(open ? to : '/app/settings?tab=plans')}>{open ? `Open ${title.toLowerCase()}` : cta}</LockedBtn>
      </div>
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
  const shareOpen = isUnlocked(state.plan, 'share')
  const insightsOpen = isUnlocked(state.plan, 'insights')
  const today = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })

  return (
    <>
      {firstDay
        ? <PageHead big title={`Hi, ${name}. Welcome. Start with a quick check-in.`} sub="This is your space, the more you interact the better Seva can support you." />
        : <PageHead big title={`Hi, ${name}.`} sub={checkedToday ? 'You’ve checked in today. Like a lotus, growth happens quietly.' : 'Take two minutes to check in today. No rush.'} />}

      {state.plan === 'foundation' && firstDay && (
        <div className="hm-plan-banner">
          <div><b>You’re on Foundation.</b> Pathway adds Insights, Goals, Journal, Share, Community, Resources and your Care circle.</div>
          <button className="hm-btn" onClick={() => nav('/app/settings?tab=plans')}>See plans</button>
        </div>
      )}

      {firstDay ? (
        <div className="hm-row">
          <div className="hm-start">
            <div className="hm-start-left">
              <div className="stack" style={{ gap: 22, padding: 12 }}>
                <span className="hm-start-badge"><img src={icStars} alt="" width={16} height={16} />START HERE</span>
                <div className="stack" style={{ gap: 20 }}>
                  <div className="hm-start-title">Daily Check-in</div>
                  <p className="hm-start-text">Open Check-in, pick a date here and add a short entry. You can also fill in a past day you missed.</p>
                </div>
              </div>
              <div className="stack" style={{ padding: 12, gap: 24, flex: 1, justifyContent: 'space-between' }}>
                <div className="hm-date">
                  <span className="hm-date-ic"><img src={icCalendar} alt="" width={16} height={16} /></span>
                  <span className="hm-date-div" />
                  <div className="stack" style={{ gap: 8 }}><span className="hm-date-l">Today</span><span className="hm-date-v">{today}</span></div>
                </div>
                <button className="hm-btn hm-btn-lg" style={{ width: 184 }} onClick={() => nav('/app/check-in')}>Daily check-in <img src={icArrowWhite} alt="" width={16} height={16} /></button>
              </div>
            </div>
            <div className="hm-observe">
              <img src={softWave} alt="" className="hm-wave" />
              <div className="hm-observe-title">What you can observe</div>
              <div className="hm-observe-chips">
                {observe.map(([ic, l]) => <span key={l} className="hm-observe-chip"><img src={ic} alt="" width={17.5} height={17.5} />{l}</span>)}
              </div>
              <button className="hm-observe-cta" onClick={() => nav('/app/check-in')}>Choose what to track <img src={icArrowGrey} alt="" width={19.7} height={19.7} /></button>
            </div>
          </div>
          <div className="hm-seva-intro">
            <SevaArt size={106} />
            <div className="hm-seva-intro-title">Hi I’m Seva</div>
            <p className="hm-seva-intro-text">I’m here to help you get the most out of Sēvana.<br />I can help you use the app, review tracked information, spot patterns, and prepare for doctor visits, but I can’t diagnose or provide therapy.</p>
            <button className="hm-btn hm-btn-lg" style={{ width: '100%', marginTop: 'auto' }} onClick={() => nav('/app/seva')}>watch how Seva can help you</button>
          </div>
        </div>
      ) : (
        <>
          <section className="hm-hero">
            <div className="hm-hero-main">
              <h2>{heavier ? 'This week has felt heavier. That’s okay.' : 'You’re finding your rhythm.'}</h2>
              <p>You still showed up {week.length} {week.length === 1 ? 'time' : 'times'}. You don’t have to fix anything today. One small thing is enough.</p>
              <div className="hm-hero-cards">
                <div className="hm-mini">
                  <div className="hm-mini-title">Reminder</div>
                  <div className="hm-mini-body">{nextAppt
                    ? <><b>{nextAppt.title}<br />{nextAppt.when}</b><br /><span className="muted">{nextAppt.provider}</span></>
                    : <><b>No appointments yet</b><br /><span className="muted">Add one from Care.</span></>}</div>
                  {nextAppt
                    ? <LockedBtn open={shareOpen} onClick={() => nav(shareOpen ? '/app/share' : '/app/settings?tab=plans')}>Prepare summary</LockedBtn>
                    : <button className="hm-btn" onClick={() => nav('/app/care?tab=appointments')}>Add appointment</button>}
                </div>
                <div className="hm-mini">
                  <div className="hm-mini-title">Summary</div>
                  <div className="hm-mini-body muted" style={{ fontWeight: 400 }}>{week.length} of 7 check-ins{mood !== null && ` · mood ${mood < 3 ? 'a little lower' : 'steady'}`}{sleep !== null && ` · sleep about ${sleep.toFixed(1)} h`}</div>
                </div>
                <div className="hm-mini">
                  <div className="hm-mini-title">Guidance</div>
                  <div className="hm-mini-body muted" style={{ fontWeight: 400, lineHeight: '21px' }}>Try a short walk, or message someone in your circle. If it feels like too much, help is one tap away.</div>
                  <button className="hm-btn hm-btn-white" onClick={() => nav('/app/resources')}>Get help now</button>
                </div>
              </div>
            </div>
            <div className="hm-seva">
              <SevaArt size={122} />
              <div className="hm-seva-bubble"><b>Hi I’m Seva</b><span>Want to go through your week, or talk to seva?</span></div>
              <div className="stack" style={{ gap: 8, width: '100%' }}>
                <button className="hm-btn" style={{ width: '100%' }} onClick={() => nav('/app/seva?prompt=week')}>Reflect on my week</button>
                <button className="hm-btn hm-btn-white" style={{ width: '100%' }} onClick={() => nav('/app/seva')}>Talk with seva</button>
              </div>
            </div>
          </section>
          <div className="hm-status">
            <div className="row nowrap" style={{ gap: 14 }}>
              <div className="row nowrap" style={{ gap: 6 }}>
                {Array.from({ length: 7 }).map((_, i) => <span key={i} className={'hm-dot' + (i < week.length ? ' on' : '')} />)}
              </div>
              <span>{week.length >= 7
                ? <><b>7 of 7 check-ins.</b> Your first pattern is ready.</>
                : <><b>{7 - week.length} more check-ins</b> to see your first pattern. No rush.</>}</span>
            </div>
            {week.length >= 7
              ? <LockedBtn open={insightsOpen} onClick={() => nav(insightsOpen ? '/app/insights' : '/app/settings?tab=plans')}>{insightsOpen ? 'See your first pattern' : 'Unlock your first pattern'}</LockedBtn>
              : <button className="hm-btn" onClick={() => nav('/app/check-in')}>Check in today</button>}
          </div>
        </>
      )}

      <div className="hm-row">
        <section className="hm-timeline">
          <div className="hm-feature-title">Health timeline</div>
          <p className="hm-timeline-sub">Keep track of your prescribed medications, record when you take them.</p>
          <div className="hm-timeline-box">
            <p>{state.timeline.length
              ? `You have ${state.timeline.length} moment${state.timeline.length > 1 ? 's' : ''} on your timeline. Keep adding health events, treatments, and medication changes.`
              : 'Keep track of important health events, treatments, medication changes, and Timelines. Build a clear record of your journey over time.'}</p>
            <button className="hm-pill" onClick={() => nav('/app/timeline')}>{state.timeline.length ? 'Open timeline' : 'Add timeline'}<img src={icArrow} alt="" width={19.7} height={19.7} /></button>
          </div>
        </section>
        <div style={{ width: 364, flexShrink: 0 }} className="hm-side">
          <FeatureCard icon={icUserAdd} title="Care circle" feature="circle" plan="Bridge" to="/app/profile?tab=circle" cta="Invite your circle"
            text="You don’t have to do this alone. Invite family or friends to add what they notice." />
        </div>
      </div>

      <div className="hm-grid3">
        <FeatureCard icon={icChart} title="Insights" feature="insights" plan="Pathway" to="/app/insights" cta="Unlock insight"
          text="See how sleep, activity and mood move together. After 7 check-ins, your first pattern appears here." />
        <FeatureCard icon={icShare} title="Share" feature="share" plan="Pathway" to="/app/share" cta="Unlock share"
          text="Bring a clear summary to your next appointment, and choose exactly what’s included." />
        <FeatureCard icon={icPeople} title="Community" feature="community" plan="Bridge" to="/app/community" cta="Unlock community"
          text="Meet people who understand, in private, hosted groups. Go at your own pace." />
      </div>
      <div className="hm-grid2">
        <FeatureCard icon={icJournal} title="Journal" feature="journal" plan="Pathway" to="/app/journal" cta="Unlock journal"
          text="Two minutes of writing, or a voice note, can lighten a heavy day. Your daily prompt is waiting." />
        <FeatureCard icon={icGoals} title="Goals" feature="goals" plan="Pathway" to="/app/goals" cta="Unlock goals"
          text="Small goals make progress easier to see. Set a few and watch them grow, one day at a time." />
      </div>
      {!firstDay && <div className="tiny muted" style={{ textAlign: 'center' }}>Last check-in: {longDate(all.map(c => c.date).sort().at(-1)!)}</div>}
    </>
  )
}
