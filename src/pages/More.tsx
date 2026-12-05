import { useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Plus, Pencil, Trash2, HeartPulse, Flag, Search, Cross, Smile, Stethoscope, Pill, Droplet, House, ShieldPlus,
  CreditCard, Download, Lock,
} from 'lucide-react'
import timelineArt from '../assets/illustrations/timeline.png'
import communityArt from '../assets/illustrations/community.png'
import shareArt from '../assets/illustrations/share.png'
import { PageHead } from '../components/Layout'
import { PlanCards } from '../components/PlanCards'
import { Modal, PasswordInput, Seg, Upgrade, useToast } from '../components/ui'
import { CircleEditor, EventModal, LifeEditor } from './Onboarding'
import { emailEnabled, updatePassword } from '../lib/auth'
import { initials, isUnlocked, recentCheckins, useStore, type TimelineEvent } from '../store'

/* ---------- Timeline ---------- */

const monthIx = (m: string) => ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m.slice(0, 3).toLowerCase())
/** Sort key for "15 October 2026", "October 2026", "2026" or an ISO date. */
function eventKey(v: string) {
  const iso = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(v)
  if (iso) return +iso[1]! * 10000 + +iso[2]! * 100 + +(iso[3] ?? 0)
  const p = v.split(' '), y = p.find(x => /^\d{4}$/.test(x)), m = p.find(x => monthIx(x) >= 0), d = p.find(x => /^\d{1,2}$/.test(x))
  return +(y ?? 0) * 10000 + (m ? monthIx(m) + 1 : 0) * 100 + +(d ?? 0)
}
/** "15 Oct 2026" style, as in the Figma timeline. */
function shortEventDate(v: string) {
  const iso = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(v)
  if (iso) return new Date(+iso[1]!, +iso[2]! - 1, +(iso[3] ?? 1)).toLocaleDateString('en-GB', iso[3] ? { day: 'numeric', month: 'short', year: 'numeric' } : { month: 'short', year: 'numeric' })
  return v.split(' ').map(x => monthIx(x) >= 0 && x.length > 3 ? x.slice(0, 3) : x).join(' ')
}

export function Timeline() {
  const { state } = useStore()
  const [params, setParams] = useSearchParams()
  const tab = (['health', 'life'] as const).find(t => t === params.get('tab')) ?? 'all'
  const [adding, setAdding] = useState<null | 'health' | 'life'>(null)
  const [editing, setEditing] = useState<TimelineEvent | null>(null)
  const [choose, setChoose] = useState(false)
  const events = state.timeline.filter(e => tab === 'all' || e.kind === tab).sort((a, b) => eventKey(b.start) - eventKey(a.start))
  const add = () => tab === 'all' ? setChoose(true) : setAdding(tab)
  return (
    <>
      <PageHead title="Life & health journey timeline" sub="Life and health moments in one place. Useful before an appointment." />
      <Seg value={tab} onChange={t => setParams(t === 'all' ? {} : { tab: t }, { replace: true })}
        options={[{ value: 'all', label: 'All' }, { value: 'health', label: 'Health' }, { value: 'life', label: 'Life' }]} />
      <div className="card stack grow" style={{ padding: 18, minHeight: 520 }}>
        <div className="between"><div className="h-md">{tab === 'all' ? 'Life & Health' : tab === 'health' ? 'Health' : 'Life'}</div>
          <button className="btn btn-primary btn-sm" onClick={add}><Plus size={13} />Add your timeline</button></div>
        {events.length === 0 ? (
          <div className="stack" style={{ alignItems: 'center', margin: 'auto', gap: 10, textAlign: 'center' }}>
            <img src={timelineArt} alt="" width={200} />
            <div className="h-lg">Start timeline</div>
            <p className="small muted" style={{ maxWidth: 340 }}>The Timeline helps you capture key moments, track progress, and see how your journey evolves over time.</p>
            {tab !== 'life' && <button className="card-muted row small" style={{ width: '100%', maxWidth: 380, border: 0, gap: 10 }} onClick={() => setAdding('health')}><HeartPulse size={14} />Add a health event</button>}
            {tab !== 'health' && <button className="card-muted row small" style={{ width: '100%', maxWidth: 380, border: 0, gap: 10 }} onClick={() => setAdding('life')}><Flag size={14} />Add a life event</button>}
            <div className="tiny" style={{ fontWeight: 500 }}>Your timeline appears here once you add a moment.</div>
          </div>
        ) : (
          <ol className="tl-list">
            {events.map(e => (
              <li key={e.id} className={e.kind}>
                <div>
                  <span className="tl-when">{shortEventDate(e.start)}{e.ongoing ? ' – ongoing' : e.end ? ` – ${shortEventDate(e.end)}` : ''} · {e.kind === 'health' ? 'Health' : 'Life'}</span>
                  <b>{e.title}</b>
                  {e.type && e.type !== e.title && <span className="tl-type">{e.type}</span>}
                  {e.details && <p>{e.details}</p>}
                </div>
                <button className="icon-btn" onClick={() => setEditing(e)} aria-label={`Edit ${e.title}`}><Pencil size={15} /></button>
              </li>
            ))}
          </ol>
        )}
      </div>
      {choose && (
        <Modal title="Add a moment" sub="What kind of moment is it?" onClose={() => setChoose(false)} width={420}>
          <button className="option-card" onClick={() => { setChoose(false); setAdding('health') }}><HeartPulse size={16} color="var(--sage)" />Health event</button>
          <button className="option-card" onClick={() => { setChoose(false); setAdding('life') }}><Flag size={16} color="var(--gold)" />Life event</button>
        </Modal>
      )}
      {adding && <EventModal kind={adding} onClose={() => setAdding(null)} />}
      {editing && <EventModal kind={editing.kind} event={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

/* ---------- Profile ---------- */

export function Profile() {
  const { state } = useStore()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = (['circle', 'life', 'health'] as const).find(t => t === params.get('tab')) ?? 'basics'
  const setTab = (t: string) => setParams(t === 'basics' ? {} : { tab: t }, { replace: true })
  const [addHealth, setAddHealth] = useState(false)
  const [editHealth, setEditHealth] = useState<TimelineEvent | null>(null)
  const health = state.timeline.filter(e => e.kind === 'health')
  const p = state.profile
  const name = state.account?.name || 'Alex William'
  const np = <span style={{ color: 'var(--ink-2)' }}>Not provided</span>
  const Row = ({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) => (
    <div style={{ padding: '14px 4px', borderBottom: '1px solid var(--line)' }}>
      <div className="row" style={{ gap: 10, marginBottom: 8 }}><span className="icon-tile" style={{ width: 26, height: 26, borderRadius: 7 }}>{icon}</span><span className="small" style={{ fontWeight: 600, fontSize: 14 }}>{title}</span></div>
      <div style={{ fontWeight: 600, fontSize: 14 }}>{children}</div>
    </div>
  )
  return (
    <>
      <PageHead title="Profile" sub="What you share here is only yours. Sēvana never shares it with anyone. It is stored anonymously, so it cannot be traced back to you." />
      <Seg value={tab} onChange={setTab} options={[{ value: 'basics', label: 'Basics' }, { value: 'circle', label: 'Care circle' }, { value: 'life', label: 'Life' }, { value: 'health', label: 'Health' }]} />
      {tab === 'basics' && <div className="card" style={{ padding: 18 }}>
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <div><div className="h-md">Profile preview</div><div className="tiny muted">Read-only summary. Empty fields are marked “Not provided”.</div></div>
          <button className="btn btn-primary btn-sm" style={{ minWidth: 140 }} onClick={() => nav('/onboarding/basics')}><Pencil size={13} />Edit</button>
        </div>
        <>
          <div className="row" style={{ gap: 10, margin: '14px 0' }}>
            <span className="avatar" style={{ width: 40, height: 40, background: 'var(--sage-100)' }}>{initials(name)}</span>
            <div><div style={{ fontWeight: 600, fontSize: 16 }}>{name}</div><div className="tiny muted">Age {p.age || '–'}</div></div>
          </div>
          <div className="grid-2" style={{ padding: '0 4px 14px', borderBottom: '1px solid var(--line)' }}>
            <div><div className="tiny muted">Name</div><div style={{ fontWeight: 600 }}>{p.firstName || np}</div></div>
            <div><div className="tiny muted">Age</div><div style={{ fontWeight: 600 }}>{p.age || np}</div></div>
            {p.city && <div><div className="tiny muted">City</div><div style={{ fontWeight: 600 }}>{p.city}</div></div>}
            {p.country && <div><div className="tiny muted">Country</div><div style={{ fontWeight: 600 }}>{p.country}</div></div>}
          </div>
          <Row icon={<Cross size={13} />} title="Diagnosis">{p.diagnoses.length ? p.diagnoses.join(', ') : np}</Row>
          <Row icon={<Smile size={13} />} title="Symptoms">{p.noticed.length ? p.noticed.join(', ') : np}</Row>
          <Row icon={<Stethoscope size={13} />} title="Care team">{state.careTeam.length ? state.careTeam.map(c => `${c.name} (${c.role})`).join(', ') : np}</Row>
          <Row icon={<Pill size={13} />} title="Medicine">{p.medicines.length ? p.medicines.map(m => `${m.name} ${m.dose}`).join(', ') : np}</Row>
          <Row icon={<Droplet size={13} />} title="Substance history">{p.substanceUse === 'none' ? 'None' : p.substanceUse === 'prefer-not' ? 'Prefer not to say' : np}</Row>
          <Row icon={<House size={13} />} title="Living situation">{p.living || np}</Row>
          <Row icon={<ShieldPlus size={13} />} title="Insurance">{p.insuranceType ? `${p.insuranceType}${p.insurancePlan ? ` · ${p.insurancePlan}` : ''}` : np}</Row>
        </>
      </div>}
      {tab === 'circle' && (isUnlocked(state.plan, 'circle') ? <CircleEditor />
        : <div className="card stack" style={{ alignItems: 'center', gap: 10, padding: 32, textAlign: 'center' }}>
          <span className="badge badge-gold"><Lock size={10} />Available with Bridge</span>
          <div className="h-md">Your care circle</div>
          <p className="small muted" style={{ maxWidth: 420, margin: 0 }}>Invite up to 3 contributors and list up to 15 care circle members.</p>
          <button className="btn btn-primary btn-sm" onClick={() => nav('/app/settings?tab=plans')}>See plans</button>
        </div>)}
      {tab === 'life' && <LifeEditor />}
      {tab === 'health' && (
        <div className="card stack" style={{ padding: 18, gap: 4 }}>
          <div className="between"><div className="h-md">Health timeline</div><button className="btn btn-primary btn-sm" onClick={() => setAddHealth(true)}><Plus size={13} />Add a health event</button></div>
          {health.length === 0 ? <div className="small muted" style={{ padding: '16px 0' }}>Not provided</div> : (
            <ol className="tl-list">{health.map(e => (
              <li key={e.id} className="health"><div><span className="tl-when">{e.start}{e.ongoing ? ' – ongoing' : e.end ? ` – ${e.end}` : ''} · {e.type}</span><b>{e.title}</b>{e.details && <p>{e.details}</p>}</div>
                <button className="icon-btn" onClick={() => setEditHealth(e)} aria-label={`Edit ${e.title}`}><Pencil size={15} /></button></li>
            ))}</ol>
          )}
        </div>
      )}
      {addHealth && <EventModal kind="health" onClose={() => setAddHealth(false)} />}
      {editHealth && <EventModal kind="health" event={editHealth} onClose={() => setEditHealth(null)} />}
    </>
  )
}

/* ---------- Share / Community ---------- */

export function Share() {
  const { state } = useStore()
  const toast = useToast()
  const [inc, setInc] = useState<string[]>(['Check-ins', 'Medicine', 'Timeline'])
  const [range, setRange] = useState('Last 30 days')
  const head = <PageHead title="Share" sub="Make a summary for your care team. You choose what’s included." />
  if (!isUnlocked(state.plan, 'share')) return <>{head}<Upgrade art={shareArt} feature="Share" /></>
  const opts = ['Check-ins', 'Medicine', 'Timeline', 'Goals', 'Journal highlights', 'Care team']
  const week = recentCheckins(state, 30)
  return (
    <>{head}
      <div className="rg" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 16 }}>
        <div className="card stack" style={{ gap: 14 }}>
          <div className="h-md">Build your summary</div>
          <div className="field"><label className="label">Time range</label>
            <select className="select" value={range} onChange={e => setRange(e.target.value)}>{['Last 7 days', 'Last 30 days', 'Last 90 days'].map(r => <option key={r}>{r}</option>)}</select></div>
          <div className="label">Include</div>
          <div className="row wrap" style={{ gap: 8 }}>{opts.map(o => <button key={o} className={'chip' + (inc.includes(o) ? ' on' : '')} onClick={() => setInc(inc.includes(o) ? inc.filter(x => x !== o) : [...inc, o])}>{o}</button>)}</div>
          <button className="btn btn-primary" onClick={() => toast.show('Summary ready to download')}><Download size={14} />Create summary</button>
        </div>
        <div className="card stack" style={{ gap: 10 }}>
          <div className="h-md">Preview</div>
          <div className="tiny muted">{state.account?.name} · {range}</div>
          {inc.includes('Check-ins') && <div className="card-muted small">{week.length} check-ins recorded.</div>}
          {inc.includes('Medicine') && <div className="card-muted small">Medicine: {state.profile.medicines.map(m => m.name).join(', ') || 'none listed'}</div>}
          {inc.includes('Timeline') && <div className="card-muted small">{state.timeline.length} timeline moments.</div>}
          {inc.includes('Goals') && <div className="card-muted small">Goals: {state.goals.map(g => g.title).join(', ') || 'none yet'}</div>}
          {inc.includes('Care team') && <div className="card-muted small">Care team: {state.careTeam.map(c => c.name).join(', ') || 'none listed'}</div>}
        </div>
      </div>
      {toast.node}
    </>
  )
}

export function Community() {
  const { state } = useStore()
  const head = <PageHead title="Connect with others" sub="Connect privately with others who may understand what you’re going through." />
  if (!isUnlocked(state.plan, 'community')) return <>{head}<Upgrade art={communityArt} feature="Community" /></>
  const groups = [['Living with bipolar', 'Weekly · Thursdays 6 PM', 14], ['Sleep and routines', 'Every other Monday', 9], ['Family and partners', 'Weekly · Sundays', 21]] as const
  return (
    <>{head}
      <div className="grid-3">
        {groups.map(([n, w, m]) => (
          <div key={n} className="card stack" style={{ gap: 8 }}>
            <span className="icon-tile"><Lock size={16} /></span>
            <div className="h-md">{n}</div><div className="tiny muted">{w} · {m} members · Private, hosted</div>
            <button className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }}>Request to join</button>
          </div>
        ))}
      </div>
    </>
  )
}

/* ---------- Resources ---------- */

const resources = [
  { title: 'Coaching for parents', tag: 'Coaching', tagCls: 'badge-blue', host: 'ML', with: 'with Martha Little', who: ['Care partner', 'Contributor'],
    text: 'For parents of children with anxiety, depression, ADHD, or schizophrenia, from someone who has sat in that waiting room, cried in that car, and found a way through.' },
  { title: 'Family support group', tag: 'Support', tagCls: 'badge-gold', host: 'JD', with: 'with Joanne Grady-Savard', who: ['Care partner', 'Contributor'],
    text: 'These sessions are about the family as a whole. Serious mental Health affects everyone: parents, partners, siblings, adult children. A facilitator helps families talk about what’s happening, together and with others who have been there.' },
]

export function Resources() {
  const { state } = useStore()
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [calc, setCalc] = useState(() => new URLSearchParams(location.hash.split('?')[1] ?? '').get('calc') === '1')
  const [c, setC] = useState({ hl: '24', perDay: '1' })
  const locked = !isUnlocked(state.plan, 'resources')
  const list = resources.filter(r => (!q || r.title.toLowerCase().includes(q.toLowerCase())) && (!type || r.tag === type))
  const hl = Number(c.hl) || 0
  return (
    <>
      <PageHead title="Resources" sub="Guides, tools, and support picked for where you are right now." />
      <div style={{ background: 'var(--danger-50)', border: '1px solid #f5c2c2', color: '#8c1d1d', borderRadius: 12, padding: '12px 14px', fontSize: 13 }}>In danger or need help now? Call or text 988 (US), or call 911.</div>
      {locked ? (
        <div className="card between"><div><div className="h-sm">More resources come with Pathway</div><div className="tiny muted">Crisis help above is always free.</div></div><a className="btn btn-primary btn-sm" href="#/app/settings?tab=plans">See plans</a></div>
      ) : <>
        <div className="card row" style={{ gap: 12 }}>
          <div className="row grow" style={{ background: '#f6f7f7', borderRadius: 999, padding: '0 14px', height: 40 }}><Search size={16} /><input className="grow" style={{ border: 0, background: 'none', outline: 'none', fontSize: 12 }} placeholder="Search by name" value={q} onChange={e => setQ(e.target.value)} /></div>
          <select className="select" style={{ width: 160, borderRadius: 8 }} value={type} onChange={e => setType(e.target.value)}><option value="">Select Type</option><option>Coaching</option><option>Support</option></select>
        </div>
        <div className="card between" style={{ border: '1px solid var(--sage)', padding: 20 }}>
          <div><div className="row" style={{ gap: 10 }}><div className="h-md">Medicine build-up</div><span className="badge badge-gray">Calculator</span></div>
            <p className="tiny" style={{ maxWidth: 460, marginTop: 8 }}>Estimates how long it takes to reach steady state. Enter the medicine, dose, times per day and half-life. This is not a personalized dosing guide.</p></div>
          <button className="btn btn-primary" onClick={() => setCalc(true)}>Open Calculator</button>
        </div>
        {list.map(r => (
          <div key={r.title} className="card stack" style={{ gap: 8, padding: 20 }}>
            <div className="row" style={{ gap: 10 }}><div className="h-md">{r.title}</div><span className={'badge ' + r.tagCls}>{r.tag}</span><span className="badge badge-gray">3 Free Session</span></div>
            <div className="row tiny"><span className="avatar" style={{ width: 26, height: 26, background: '#f1f2f2', fontSize: 9 }}>{r.host}</span>{r.with}</div>
            <div className="small" style={{ fontWeight: 500, fontSize: 13 }}>Who it’s for</div>
            <div className="row">{r.who.map(w => <span key={w} className={'badge ' + (w === 'Care partner' ? 'badge-gold' : 'badge-blue')}>{w}</span>)}</div>
            <div className="small" style={{ fontWeight: 500, fontSize: 13 }}>What to expect</div>
            <p className="tiny" style={{ maxWidth: 560 }}>{r.text}</p>
          </div>
        ))}
      </>}
      {calc && (
        <Modal title="Medicine build-up" sub="Most medicines reach steady state after about 4 to 5 half-lives." onClose={() => setCalc(false)}>
          <div className="grid-2">
            <div className="field"><label className="label">Half-life (hours)</label><input className="input" inputMode="decimal" value={c.hl} onChange={e => setC({ ...c, hl: e.target.value })} /></div>
            <div className="field"><label className="label">Times per day</label><input className="input" inputMode="numeric" value={c.perDay} onChange={e => setC({ ...c, perDay: e.target.value })} /></div>
          </div>
          <div className="card-muted small">Steady state in about <b>{((hl * 4.5) / 24).toFixed(1)} days</b> ({Math.round(hl * 4.5)} hours). This is not a personalized dosing guide. Ask your prescriber.</div>
        </Modal>
      )}
    </>
  )
}

/* ---------- Settings ---------- */

export function Settings() {
  const { state, update, reset } = useStore()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') ?? 'account') as 'account' | 'privacy' | 'plans' | 'notifications'
  const toast = useToast()
  const [name, setName] = useState(state.account?.name ?? '')
  const [pw, setPw] = useState({ cur: '', next: '', confirm: '' })
  const twoStep = state.prefs.twoStep
  const setTwoStep = (v: boolean) => update(s => ({ ...s, prefs: { ...s.prefs, twoStep: v } }))
  const notif = state.prefs.notifications
  const setNotif = (v: typeof notif) => update(s => ({ ...s, prefs: { ...s.prefs, notifications: v } }))
  const [confirmDelete, setConfirmDelete] = useState(false)
  return (
    <>
      <PageHead big title="Settings" sub="Take your time. Change anything, anytime." />
      <Seg value={tab} onChange={v => setParams({ tab: v })} options={[{ value: 'account', label: 'Account' }, { value: 'privacy', label: 'Privacy and data' }, { value: 'plans', label: 'Plans and billing' }, { value: 'notifications', label: 'Notification' }]} />
      {tab === 'account' && <>
        <div className="card stack" style={{ gap: 12 }}>
          <div><div className="h-md">Account settings</div><div className="tiny muted">Your identity and account actions.</div></div>
          <div className="grid-2">
            <div className="field"><label className="label">Name</label><input className="input" value={name} onChange={e => setName(e.target.value)} /></div>
            <div className="field"><label className="label">Email</label><input className="input" value={`${state.account?.email ?? ''} (fixed)`} disabled /></div>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-outline btn-sm" onClick={() => setName(state.account?.name ?? '')}>Cancel</button>
            <button className="btn btn-primary btn-sm" onClick={() => { update(s => ({ ...s, account: s.account ? { ...s.account, name } : s.account })); toast.show('Saved') }}>Save</button>
          </div>
        </div>
        <div className="card stack" style={{ gap: 12 }}>
          <div><div className="h-md">Security</div><div className="tiny muted">Manage your password and security settings.</div></div>
          <div className="grid-3">
            <div className="field"><label className="label">Current password</label><PasswordInput placeholder="Current password" value={pw.cur} onChange={v => setPw({ ...pw, cur: v })} /></div>
            <div className="field"><label className="label">New password</label><PasswordInput placeholder="New password" value={pw.next} onChange={v => setPw({ ...pw, next: v })} /></div>
            <div className="field"><label className="label">Confirm new password</label><PasswordInput placeholder="Confirm new password" value={pw.confirm} onChange={v => setPw({ ...pw, confirm: v })} /></div>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-outline btn-sm" onClick={() => setPw({ cur: '', next: '', confirm: '' })}>Cancel</button>
            <button className="btn btn-primary btn-sm" disabled={pw.next.length < 8 || pw.next !== pw.confirm} onClick={async () => { const r = await updatePassword(pw.next); if (r.error) return toast.show(r.error); if (!emailEnabled) update(s => ({ ...s, account: s.account ? { ...s.account, password: pw.next } : s.account })); setPw({ cur: '', next: '', confirm: '' }); toast.show('Password updated') }}>Update password</button>
          </div>
          <div className="between card-muted"><div><div className="small" style={{ fontWeight: 600 }}>Two-step sign-in</div><div className="tiny muted">A code each time you sign in on a new device.</div></div>
            <Toggle on={twoStep} onChange={setTwoStep} /></div>
          <div className="small" style={{ fontWeight: 600 }}>Where you’re signed in (up to 3)</div>
          <div className="between card-muted"><div><div className="small">This browser</div><div className="tiny muted">This device</div></div><span className="badge badge-sage">Active now</span></div>
          <button className="btn btn-outline btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => toast.show('Signed out of other devices')}>Sign out of all other devices</button>
        </div>
      </>}
      {tab === 'privacy' && (
        <div className="card stack" style={{ gap: 12 }}>
          <div><div className="h-md">Privacy and data</div><div className="tiny muted">What you share is only yours. Sēvana never shares it with anyone.</div></div>
          <div className="between card-muted"><div className="small">Download a copy of my data</div><button className="btn btn-outline btn-sm" onClick={() => {
            const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
            const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'sevana-data.json'; a.click()
          }}><Download size={13} />Download</button></div>
          <div className="between card-muted"><div><div className="small">Delete my account and data</div><div className="tiny muted">In this preview, this clears everything saved in your browser.</div></div>
            <button className="btn btn-sm" style={{ background: 'var(--danger)', color: '#fff' }} onClick={() => setConfirmDelete(true)}><Trash2 size={13} />Delete</button></div>
        </div>
      )}
      {confirmDelete && (
        <Modal title="Delete everything?" sub="This clears your account and all entries saved in this browser." onClose={() => setConfirmDelete(false)} width={420}>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-outline btn-sm" onClick={() => setConfirmDelete(false)}>Cancel</button>
            <button className="btn btn-sm" style={{ background: 'var(--danger)', color: '#fff' }} onClick={() => { reset(); nav('/signup') }}>Delete</button>
          </div>
        </Modal>
      )}
      {tab === 'plans' && <>
        <div className="card stack" style={{ gap: 14 }}>
          <div><div className="h-md">You are on {state.plan[0]!.toUpperCase() + state.plan.slice(1)}</div><div className="tiny muted">Manage your billing and subscription. In this preview, choosing a plan switches it right away so you can see every screen.</div></div>
          <PlanCards current={state.plan} onChoose={p => { update(s => ({ ...s, plan: p })); toast.show(`Switched to ${p[0]!.toUpperCase() + p.slice(1)}`) }} />
        </div>
        <div className="card stack" style={{ gap: 10 }}>
          <div><div className="h-md">Payment method</div><div className="tiny muted">Handled separately from your health record.</div></div>
          <div className="between card-muted"><div className="row"><CreditCard size={18} /><div><div className="small" style={{ fontWeight: 500 }}>Visa ending 4242 <span className="badge badge-sage">Default</span></div><div className="tiny muted">Expires 08/28</div></div></div>
            <div className="row"><button className="btn btn-outline btn-sm">Update card</button><button className="btn btn-ghost btn-sm">Remove</button></div></div>
        </div>
      </>}
      {tab === 'notifications' && (
        <div className="card stack" style={{ gap: 10 }}>
          <div className="h-md">Notification</div>
          {([['checkin', 'Daily check-in reminder', 'A gentle nudge once a day.'], ['appt', 'Appointment reminders', 'The day before and an hour before.'], ['circle', 'Care circle activity', 'When someone in your circle adds an observation.'], ['product', 'News from Sevana', 'Occasional updates about new features.']] as const).map(([k, t, d]) => (
            <div key={k} className="between card-muted"><div><div className="small" style={{ fontWeight: 500 }}>{t}</div><div className="tiny muted">{d}</div></div><Toggle on={notif[k]} onChange={v => setNotif({ ...notif, [k]: v })} /></div>
          ))}
        </div>
      )}
      {toast.node}
    </>
  )
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} style={{ width: 38, height: 22, borderRadius: 99, border: 0, background: on ? 'var(--sage)' : '#d7d9dc', position: 'relative', transition: 'background .15s' }}>
      <span style={{ position: 'absolute', top: 3, left: on ? 19 : 3, width: 16, height: 16, borderRadius: 99, background: '#fff', transition: 'left .15s' }} />
    </button>
  )
}
