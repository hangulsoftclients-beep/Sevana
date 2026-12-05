import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Send, Mic, Target, Plus, Pencil, Trash2, HeartPulse, Flag, Search, Cross, Smile, Stethoscope, Pill, Droplet, House, ShieldPlus,
  CreditCard, Download, Lock, Clock,
} from 'lucide-react'
import sevaFlower from '../assets/illustrations/seva-flower.png'
import timelineArt from '../assets/illustrations/timeline.png'
import communityArt from '../assets/illustrations/community.png'
import shareArt from '../assets/illustrations/share.png'
import { PageHead } from '../components/Layout'
import { PlanCards } from '../components/PlanCards'
import { Modal, PasswordInput, Seg, Upgrade, useToast } from '../components/ui'
import { EventModal } from './Onboarding'
import { emailEnabled, updatePassword } from '../lib/auth'
import { initials, isUnlocked, recentCheckins, uid, useStore, type Appointment, type CarePerson } from '../store'

/* ---------- Talk with Seva ---------- */

function sevaReply(text: string, weekCount: number): string {
  const t = text.toLowerCase()
  if (/(suicid|kill myself|end it|hurt myself|self.?harm)/.test(t))
    return 'I’m really glad you told me. You deserve support right now from a person. Please call or text 988 (US), or call 911 if you’re in danger. Would you like me to open Resources?'
  if (t.includes('week')) return `You checked in ${weekCount} ${weekCount === 1 ? 'time' : 'times'} this week. What stood out to you most, a hard moment or a lighter one?`
  if (/(sleep|tired|insomnia)/.test(t)) return 'Sleep has been on your mind. What does a typical night look like lately? One small step could be noting your sleep hours in today’s check-in.'
  if (/(anxious|anxiety|worried|panic|on edge)/.test(t)) return 'That sounds like a lot to carry. When the worry shows up, where do you notice it first? If it helps, you could try three slow breaths before we keep talking. Only if you want to.'
  if (/(doctor|appointment|visit)/.test(t)) return 'Let’s get you ready. What’s the one thing you most want your doctor to understand? I can help you turn your check-ins into a short summary.'
  return 'Thank you for sharing that. What feels most important about it to you right now? If you’d like, one small next step could be writing it in today’s check-in.'
}

export function Seva() {
  const { state, update } = useStore()
  const [params] = useSearchParams()
  const [msg, setMsg] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const weekCount = recentCheckins(state).length
  const send = (text: string) => {
    if (!text.trim()) return
    update(s => ({ ...s, sevaChat: [...s.sevaChat, { from: 'me', text }, { from: 'seva', text: sevaReply(text, weekCount) }] }))
    setMsg('')
  }
  useEffect(() => { if (params.get('prompt') === 'week' && state.sevaChat.length === 0) send('Can we reflect on my week?') // eslint-disable-line
  }, [])
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [state.sevaChat.length])
  return (
    <>
      <PageHead title="Ask Seva" sub="A supportive space to ask questions, reflect on your experiences, and find helpful guidance." />
      <div className="small" style={{ background: '#fdf0cf', borderRadius: 12, padding: '10px 14px', fontSize: 11 }}>Disclaimer : Seva is an AI guide, not a clinician. It can make mistakes and doesn't give medical advice.</div>
      <div className="card stack grow" style={{ minHeight: 520 }}>
        <div className="grow stack" style={{ gap: 10, overflowY: 'auto', padding: 8 }}>
          {state.sevaChat.length === 0 ? (
            <div className="stack" style={{ alignItems: 'center', margin: 'auto', gap: 12 }}>
              <img src={sevaFlower} alt="" width={150} className="blend" />
              <div className="h-sm" style={{ fontWeight: 500 }}>How Seva helps</div>
              <div className="card-muted stack tiny muted" style={{ width: '100%', maxWidth: 400, alignItems: 'center', gap: 8, padding: 24 }}>
                <span>Asks open questions about your experience.</span><span>Reflects back what you say.</span><span>Offers one small next step, a choice and not a demand.</span>
              </div>
            </div>
          ) : state.sevaChat.map((m, i) => (
            <div key={i} style={{ alignSelf: m.from === 'me' ? 'flex-end' : 'flex-start', maxWidth: '70%', background: m.from === 'me' ? 'var(--sage)' : '#f4f5f5', color: m.from === 'me' ? '#fff' : 'var(--ink)', padding: '10px 14px', borderRadius: 16, fontSize: 13 }}>{m.text}</div>
          ))}
          <div ref={end} />
        </div>
        <form className="row" style={{ gap: 10 }} onSubmit={e => { e.preventDefault(); send(msg) }}>
          <input className="input" style={{ background: '#f6f7f7', border: 0, height: 40 }} placeholder="Type your message ..." value={msg} onChange={e => setMsg(e.target.value)} />
          <button type="button" className="icon-btn" title="Goals"><Target size={17} /></button>
          <button type="button" className="icon-btn" title="Voice"><Mic size={17} /></button>
          <button type="submit" className="icon-btn" style={{ background: 'var(--sage)', color: '#fff', width: 40, height: 40 }}><Send size={16} /></button>
        </form>
      </div>
    </>
  )
}

/* ---------- Care ---------- */

export function Care() {
  const { state, update } = useStore()
  const [tab, setTab] = useState<'team' | 'appointments' | 'medicine'>('team')
  const [when, setWhen] = useState<'current' | 'past'>('current')
  const [person, setPerson] = useState<CarePerson | null>(null)
  const [appt, setAppt] = useState<Partial<Appointment> | null>(null)
  const [medOpen, setMedOpen] = useState(false)
  const [med, setMed] = useState({ name: '', dose: '', often: '', form: '' })
  const people = state.careTeam.filter(p => (when === 'past') === !!p.past)
  const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <>
      <PageHead title="Care" sub="Care team, appointments and medicine in one place." />
      <Seg value={tab} onChange={setTab} options={[{ value: 'team', label: 'Care team' }, { value: 'appointments', label: 'Appointments' }, { value: 'medicine', label: 'Medicine' }]} />
      <div className="card stack" style={{ gap: 14, padding: 18 }}>
        {tab === 'team' && <>
          <div className="between"><div className="h-md">{when === 'current' ? 'Current care team' : 'Past care team'}</div>
            <Seg style={{ width: 170 }} value={when} onChange={setWhen} options={[{ value: 'current', label: 'Current' }, { value: 'past', label: 'Past' }]} /></div>
          {people.length === 0 && <div className="small muted">No one here yet.</div>}
          {people.map(p => (
            <div key={p.id} className="between" style={{ padding: '4px 10px' }}>
              <div><div className="small" style={{ fontWeight: 600 }}>{p.name}</div><div className="small muted">{p.role}</div><div className="small muted">Start date: {fmt(p.startDate)}</div></div>
              {!p.past && <div className="row">
                <button className="btn btn-primary btn-sm" onClick={() => setAppt({ provider: p.name })}><Plus size={13} />Add appointment</button>
                <button className="btn btn-primary btn-sm" onClick={() => setPerson(p)}><Pencil size={13} />Edit</button>
                <button className="btn btn-outline btn-sm" onClick={() => update(s => ({ ...s, careTeam: s.careTeam.map(x => x.id === p.id ? { ...x, past: true } : x) }))}><Trash2 size={13} />End</button>
              </div>}
            </div>
          ))}
          {when === 'current' && <button className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setPerson({ id: '', name: '', role: 'Psychiatrist', startDate: new Date().toISOString() })}><Plus size={14} />Add someone</button>}
        </>}
        {tab === 'appointments' && <>
          <div className="between"><div className="h-md">Appointments</div><button className="btn btn-primary btn-sm" onClick={() => setAppt({})}><Plus size={13} />Add appointment</button></div>
          {state.appointments.length === 0 && <div className="small muted">No appointments yet.</div>}
          {state.appointments.map(a => (
            <div key={a.id} className="card-muted between">
              <div><div className="small" style={{ fontWeight: 600 }}>{a.title}</div><div className="tiny muted">{a.when} · {a.provider}{a.location && ` · ${a.location}`}</div></div>
              <Trash2 size={14} style={{ cursor: 'pointer' }} onClick={() => update(s => ({ ...s, appointments: s.appointments.filter(x => x.id !== a.id) }))} />
            </div>
          ))}
        </>}
        {tab === 'medicine' && <>
          <div className="between"><div className="h-md">Current medicine</div><button className="btn btn-primary btn-sm" onClick={() => setMedOpen(true)}><Plus size={13} />Add medicine</button></div>
          {state.profile.medicines.length === 0 && <div className="small muted">No medicine added yet.</div>}
          {state.profile.medicines.map((m, i) => (
            <div key={i} className="card-muted between">
              <div className="row"><span className="icon-tile" style={{ width: 30, height: 30 }}><Pill size={14} /></span><div><div className="small" style={{ fontWeight: 600 }}>{m.name} {m.dose}</div><div className="tiny muted">{[m.often, m.form].filter(Boolean).join(' · ')}</div></div></div>
              <Trash2 size={14} style={{ cursor: 'pointer' }} onClick={() => update(s => ({ ...s, profile: { ...s.profile, medicines: s.profile.medicines.filter((_, j) => j !== i) } }))} />
            </div>
          ))}
        </>}
      </div>
      {person && (
        <Modal title={person.id ? 'Edit care team member' : 'Add someone'} onClose={() => setPerson(null)}>
          <div className="field"><label className="label">Name</label><input className="input" placeholder="e.g; Dr John" value={person.name} onChange={e => setPerson({ ...person, name: e.target.value })} /></div>
          <div className="field"><label className="label">Role</label><select className="select" value={person.role} onChange={e => setPerson({ ...person, role: e.target.value })}>{['Psychiatrist', 'Primary care doctor', 'Therapist', 'Care coordinator', 'Peer support specialist', 'Other'].map(r => <option key={r}>{r}</option>)}</select></div>
          <div className="field"><label className="label">Start date</label><input className="input" type="date" value={person.startDate.slice(0, 10)} onChange={e => setPerson({ ...person, startDate: new Date(e.target.value).toISOString() })} /></div>
          <button className="btn btn-primary" disabled={!person.name.trim()} onClick={() => {
            update(s => ({ ...s, careTeam: person.id ? s.careTeam.map(x => x.id === person.id ? person : x) : [...s.careTeam, { ...person, id: uid() }] })); setPerson(null)
          }}>Save</button>
        </Modal>
      )}
      {appt && (
        <Modal title="Add appointment" onClose={() => setAppt(null)} width={520}>
          {([['title', 'Appointment title', 'e.g; Follow-up session'], ['provider', 'Doctor or provider', 'e.g; Dr. Lee'], ['when', 'Date and time', ''], ['location', 'Location or meeting link', 'e.g; Clinic or video link']] as const).map(([k, l, ph]) => (
            <div key={k} className="field"><label className="label">{l}</label>
              <input className="input" type={k === 'when' ? 'datetime-local' : 'text'} placeholder={ph} value={(appt[k] as string) ?? ''} onChange={e => setAppt({ ...appt, [k]: e.target.value })} /></div>
          ))}
          <div className="field"><label className="label">Notes <span className="opt">(optional)</span></label><textarea className="textarea" value={appt.notes ?? ''} onChange={e => setAppt({ ...appt, notes: e.target.value })} /></div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-outline btn-sm" onClick={() => setAppt(null)}>Cancel</button>
            <button className="btn btn-primary btn-sm" disabled={!appt.title} onClick={() => {
              const when = appt.when ? new Date(appt.when).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Date to be set'
              update(s => ({ ...s, appointments: [...s.appointments, { id: uid(), title: appt.title!, provider: appt.provider ?? '', when, location: appt.location ?? '', notes: appt.notes ?? '' }] })); setAppt(null)
            }}>Save appointment</button>
          </div>
        </Modal>
      )}
      {medOpen && (
        <Modal title="Add medicine" onClose={() => setMedOpen(false)}>
          <div className="field"><label className="label">Medicine name</label><input className="input" value={med.name} onChange={e => setMed({ ...med, name: e.target.value })} /></div>
          <div className="grid-3">
            <div className="field"><label className="label">Dose</label><input className="input" placeholder="e.g; 5mg" value={med.dose} onChange={e => setMed({ ...med, dose: e.target.value })} /></div>
            <div className="field"><label className="label">How often</label><input className="input" placeholder="Daily" value={med.often} onChange={e => setMed({ ...med, often: e.target.value })} /></div>
            <div className="field"><label className="label">Form</label><input className="input" placeholder="Tablet" value={med.form} onChange={e => setMed({ ...med, form: e.target.value })} /></div>
          </div>
          <button className="btn btn-primary" disabled={!med.name.trim()} onClick={() => { update(s => ({ ...s, profile: { ...s.profile, medicines: [...s.profile.medicines, med] } })); setMed({ name: '', dose: '', often: '', form: '' }); setMedOpen(false) }}>Add</button>
        </Modal>
      )}
    </>
  )
}

/* ---------- Timeline ---------- */

export function Timeline() {
  const { state, update } = useStore()
  const [adding, setAdding] = useState<null | 'health' | 'life'>(null)
  const [choose, setChoose] = useState(false)
  const events = state.timeline
  return (
    <>
      <PageHead title="Life & health journey timeline" sub="Life and health moments in one place. Useful before an appointment." />
      <div className="card stack grow" style={{ padding: 18, minHeight: 520 }}>
        <div className="between"><div className="h-md">Life &amp; Health</div><button className="btn btn-primary btn-sm" onClick={() => setChoose(true)}><Plus size={13} />Add a moment</button></div>
        {events.length === 0 ? (
          <div className="stack" style={{ alignItems: 'center', margin: 'auto', gap: 10, textAlign: 'center' }}>
            <img src={timelineArt} alt="" width={200} className="blend" />
            <div className="h-lg">Start timeline</div>
            <p className="small muted" style={{ maxWidth: 340 }}>The Timeline helps you capture key moments, track progress, and see how your journey evolves over time.</p>
            <button className="card-muted row small" style={{ width: '100%', maxWidth: 380, border: 0, gap: 10 }} onClick={() => setAdding('health')}><HeartPulse size={14} />Add a health event</button>
            <button className="card-muted row small" style={{ width: '100%', maxWidth: 380, border: 0, gap: 10 }} onClick={() => setAdding('life')}><Flag size={14} />Add a life event</button>
            <div className="tiny" style={{ fontWeight: 500 }}>Your timeline appears here once you add a moment.</div>
          </div>
        ) : (
          <div className="stack" style={{ marginTop: 20, paddingLeft: 24, borderLeft: '2px solid var(--sage-200)', gap: 18 }}>
            {[...events].reverse().map(e => (
              <div key={e.id} style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: -32, top: 6, width: 14, height: 14, borderRadius: 99, background: e.kind === 'health' ? 'var(--sage)' : 'var(--gold)', border: '3px solid #fff' }} />
                <div className="card-muted between" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div className="row" style={{ gap: 8 }}><span className={'badge ' + (e.kind === 'health' ? 'badge-sage' : 'badge-gold')}>{e.kind === 'health' ? 'Health' : 'Life'}</span><span className="tiny muted"><Clock size={10} /> {e.start}{e.ongoing ? ' – ongoing' : e.end ? ` – ${e.end}` : ''}</span></div>
                    <div className="small" style={{ fontWeight: 600, marginTop: 6 }}>{e.title}</div>
                    <div className="tiny muted">{e.type}</div>
                    {e.details && <p className="small" style={{ marginTop: 6 }}>{e.details}</p>}
                  </div>
                  <Trash2 size={14} style={{ cursor: 'pointer' }} onClick={() => update(s => ({ ...s, timeline: s.timeline.filter(x => x.id !== e.id) }))} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {choose && (
        <Modal title="Add a moment" sub="What kind of moment is it?" onClose={() => setChoose(false)} width={420}>
          <button className="option-card" onClick={() => { setChoose(false); setAdding('health') }}><HeartPulse size={16} color="var(--sage)" />Health event</button>
          <button className="option-card" onClick={() => { setChoose(false); setAdding('life') }}><Flag size={16} color="var(--gold)" />Life event</button>
        </Modal>
      )}
      {adding && <EventModal kind={adding} onClose={() => setAdding(null)} />}
    </>
  )
}

/* ---------- Profile ---------- */

export function Profile() {
  const { state } = useStore()
  const nav = useNavigate()
  const [tab, setTab] = useState<'basics' | 'circle' | 'life' | 'health'>('basics')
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
      <div className="card" style={{ padding: 18 }}>
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <div><div className="h-md">Profile preview</div><div className="tiny muted">Read-only summary. Empty fields are marked “Not provided”.</div></div>
          <button className="btn btn-primary btn-sm" style={{ minWidth: 140 }} onClick={() => nav(tab === 'basics' ? '/onboarding/basics' : tab === 'circle' ? '/onboarding/care-circle' : tab === 'life' ? '/onboarding/life' : '/onboarding/health')}><Pencil size={13} />Edit</button>
        </div>
        {tab === 'basics' && <>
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
        </>}
        {tab === 'circle' && <div className="small muted" style={{ padding: '20px 4px' }}>{isUnlocked(state.plan, 'circle') ? 'Invite contributors and circle members from Edit.' : 'Your care circle is available with the Bridge plan.'}</div>}
        {tab === 'life' && <div className="stack" style={{ gap: 10, paddingTop: 14 }}>
          {Object.entries(state.lifeChapters).filter(([, v]) => v).length === 0 ? <div className="small muted">Not provided</div>
            : Object.entries(state.lifeChapters).filter(([, v]) => v).map(([k, v]) => <div key={k} className="card-muted"><div className="tiny muted">{k}</div><div className="small">{v}</div></div>)}
        </div>}
        {tab === 'health' && <div className="stack" style={{ gap: 10, paddingTop: 14 }}>
          {state.timeline.filter(e => e.kind === 'health').length === 0 ? <div className="small muted">Not provided</div>
            : state.timeline.filter(e => e.kind === 'health').map(e => <div key={e.id} className="card-muted"><div className="small" style={{ fontWeight: 600 }}>{e.type}</div><div className="tiny muted">{e.title} · {e.start}</div></div>)}
        </div>}
      </div>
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
  const [calc, setCalc] = useState(false)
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
  const [twoStep, setTwoStep] = useState(false)
  const [notif, setNotif] = useState({ checkin: true, appt: true, circle: true, product: false })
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
