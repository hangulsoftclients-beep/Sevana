import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, Check, ChevronRight, ChevronUp, ChevronDown, Plus, Crown, User, Users, Stethoscope,
  Pill, Droplet, House, ShieldPlus, Smile, CircleCheck, Pencil, Trash2, Activity, Baby, School, Briefcase, Sun, Sparkles, X,
} from 'lucide-react'
import signupArt from '../assets/illustrations/signup.png'
import circleArt from '../assets/illustrations/circle.png'
import { PlanCards } from '../components/PlanCards'
import { CharArea, Modal } from '../components/ui'
import { isUnlocked, uid, useStore, type Profile, type TimelineEvent } from '../store'

/* ---------- shared bits ---------- */

const stepNames = ['Basics', 'Care circle', 'Life journey', 'Health journey']
const stepShort = ['Basics', 'Care circle', 'Life', 'Health']

function Steps({ current }: { current: number }) {
  return (
    <div className="steps">
      {stepNames.map((n, i) => {
        const cls = i < current ? 'done' : i === current ? 'current' : ''
        return <span key={n} className={'step ' + cls}>{i < current ? <><Check size={13} />{current >= 2 ? stepShort[i] : n}</> : `${i + 1} · ${current >= 2 ? stepShort[i] : n}`}</span>
      })}
    </div>
  )
}

function StepHeader({ step, title, sub }: { step: number; title: string; sub: string }) {
  return (
    <div className="card stack" style={{ gap: 6, padding: '16px 18px 18px' }}>
      <div className="tiny muted" style={{ fontWeight: 500 }}>Step {step + 1} of 4 · Set up your profile</div>
      <div className="h-lg">{title}</div>
      <div className="small muted" style={{ marginBottom: 12 }}>{sub}</div>
      <Steps current={step} />
    </div>
  )
}

function Section({ icon, title, sub, children, right }: { icon: ReactNode; title: ReactNode; sub?: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="card">
      <div className="section-head">
        <span className="icon-tile">{icon}</span>
        <div className="grow"><div className="h-sm">{title}</div>{sub && <div className="tiny muted">{sub}</div>}</div>
        {right}
      </div>
      {children}
    </div>
  )
}

function FooterBar({ onBack, onSkip, onNext, note, nextLabel = 'Save and continue' }: { onBack?: () => void; onSkip?: () => void; onNext: () => void; note?: string; nextLabel?: string }) {
  return (
    <div className="card between" style={{ padding: '12px 14px' }}>
      {onBack ? <button className="btn btn-ghost btn-sm" onClick={onBack}><ArrowLeft size={14} />Back</button> : <span className="tiny muted">{note}</span>}
      <div className="row">
        {onSkip && <button className="btn btn-ghost btn-sm" onClick={onSkip}>Skip</button>}
        <button className="btn btn-primary btn-sm" onClick={onNext}>{nextLabel}<ChevronRight size={14} /></button>
      </div>
    </div>
  )
}

function Chips({ options, value, onToggle, single }: { options: string[]; value: string[]; onToggle: (v: string) => void; single?: boolean }) {
  return (
    <div className="row wrap" style={{ gap: 8 }}>
      {options.map(o => (
        <button key={o} type="button" className={'chip' + (value.includes(o) ? ' on' : '')} onClick={() => onToggle(o)}>
          {single && value.includes(o) && <Check size={12} />}{o}
        </button>
      ))}
    </div>
  )
}

const toggle = (arr: string[], v: string) => arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v]

/* ---------- Plan ---------- */

export function PlanStep() {
  const { state, update } = useStore()
  const nav = useNavigate()
  return (
    <div className="ob" style={{ padding: '36px 32px' }}>
      <div style={{ textAlign: 'center', marginBottom: 28 }}>
        <h1 style={{ fontSize: 36, fontWeight: 600 }}>Choose your plan</h1>
        <p className="muted" style={{ fontSize: 18 }}>Pick a plan that fits. You can change anytime.</p>
      </div>
      <div style={{ maxWidth: 1320, margin: '0 auto' }}>
        <PlanCards current={state.plan} onChoose={p => { update(s => ({ ...s, plan: p })); nav('/onboarding/basics') }} />
        <div className="between" style={{ marginTop: 16 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => nav('/create-account')}><ArrowLeft size={14} />Back</button>
          <button className="btn btn-primary" style={{ minWidth: 160 }} onClick={() => nav('/onboarding/basics')}>Skip <ChevronRight size={14} /></button>
        </div>
      </div>
    </div>
  )
}

/* ---------- Step 1: Basics ---------- */

const diagnoses = ['Schizophrenia', 'Schizoaffective disorder', 'Bipolar I disorder', 'Bipolar II disorder', 'Anxiety disorder', 'OCD']
const noticedGroups: [string, string[]][] = [
  ['Sleep', ['Trouble falling or staying asleep', 'Sleeping much more than usual', 'Sleeping much less than usual', 'Days and nights mixed up', 'Nothing unusual']],
  ['Mood and feelings', ['Low mood or sadness', 'Losing interest in things', 'Feeling hopeless or guilty', 'Unusually high or wound up', 'Racing thoughts', 'Irritable or short-tempered', 'Nothing here lately']],
  ['Worry and tension', ['Anxious or on edge', 'Panic', 'Restless, can’t settle', 'Angry outbursts', 'Nothing here lately']],
  ['Thinking and focus', ['Hard to concentrate', 'Memory problems', 'Confused or disoriented', 'Hard to plan or make decisions', 'Nothing here lately']],
  ['Unusual experiences', ['Hearing or seeing things others don’t', 'Strong suspicion or fear of others', 'Beliefs that feel fixed, even when others disagree', 'Feeling watched or controlled', 'Nothing here lately']],
  ['Speech and communication', ['Talking much more than usual', 'Talking much less than usual', 'Hard to follow, jumping between topics', 'Withdrawing from conversation', 'Nothing here lately']],
  ['Daily life and behavior', ['Pulling away from people', 'Low motivation or energy', 'Hard to keep up with self-care', 'Trouble with work, school, or chores', 'Risky or impulsive choices', 'Using alcohol or other substances more', 'Nothing here lately']],
]
const careRoles = ['Psychiatrist', 'Primary care doctor', 'Therapist', 'Care coordinator', 'Peer support specialist', 'Other']
const livingOptions = ['On my own', 'With family and friends', 'In a facility', 'Other']

export function BasicsStep() {
  const { state, update } = useStore()
  const nav = useNavigate()
  const [p, setP] = useState<Profile>({ ...state.profile, firstName: state.profile.firstName || state.account?.name.split(' ')[0] || '' })
  const [other, setOther] = useState('')
  const [noticedOther, setNoticedOther] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [lastNoticed, setLastNoticed] = useState<string | null>(null)
  const [care, setCare] = useState({ name: '', often: '' })
  const [careList, setCareList] = useState<{ role: string; name: string; often: string }[]>([])
  const [med, setMed] = useState({ name: '', dose: '', often: '', form: '' })
  const [noMed, setNoMed] = useState(false)
  const [noInsurance, setNoInsurance] = useState(false)
  const [err, setErr] = useState('')
  const set = (patch: Partial<Profile>) => setP({ ...p, ...patch })

  const save = () => {
    if (!p.firstName.trim() || !p.age.trim()) { setErr('First name and age are needed to continue.'); window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    update(s => ({
      ...s, profile: p,
      careTeam: [...s.careTeam, ...careList.map(c => ({ id: uid(), name: c.name, role: c.role, startDate: new Date().toISOString() }))],
    }))
    nav('/onboarding/care-circle')
  }

  const groups = showAll ? noticedGroups : noticedGroups.slice(0, 3)

  return (
    <div className="ob">
      <div className="ob-split">
        <div className="ob-art">
          <h2>Understanding you is the first step</h2>
          <img src={signupArt} alt="" style={{ width: '100%', maxWidth: 460 }} />
          <p>Every wellness journey is different. Share a little about yourself and how you've been feeling so we can better understand your needs and create a more personalized experience.</p>
        </div>
        <div className="stack" style={{ gap: 12 }}>
          <StepHeader step={0} title="Tell us a little about you." sub="It only takes about 2 minutes, and you can change any of this later." />

          <Section icon={<User size={14} />} title="Basics" sub="Enter your details.">
            <div className="grid-2">
              <div className="field"><label className="label">First name/ Nick name <span className="req">*</span></label>
                <input className="input" placeholder="Alex" value={p.firstName} onChange={e => set({ firstName: e.target.value })} /></div>
              <div className="field"><label className="label">Age <span className="req">*</span></label>
                <input className="input" placeholder="e.g; 18" inputMode="numeric" value={p.age} onChange={e => set({ age: e.target.value.replace(/\D/g, '') })} /></div>
              <div className="field"><label className="label">City<span className="opt">(optional)</span></label>
                <input className="input" placeholder="e.g; New york" value={p.city} onChange={e => set({ city: e.target.value })} /></div>
              <div className="field"><label className="label">Country<span className="opt">(optional)</span></label>
                <input className="input" placeholder="e.g; USA" value={p.country} onChange={e => set({ country: e.target.value })} /></div>
              <div className="field"><label className="label">Pronouns<span className="opt">(optional)</span></label>
                <select className="select" value={p.pronouns} onChange={e => set({ pronouns: e.target.value })}>
                  <option value="">Choose, or leave blank</option>{['She/her', 'He/him', 'They/them', 'Another'].map(o => <option key={o}>{o}</option>)}
                </select></div>
              <div className="field"><label className="label">Race or ethnicity<span className="opt">(optional)</span></label>
                <select className="select" value={p.race} onChange={e => set({ race: e.target.value })}>
                  <option value="">Choose, or leave blank</option>
                  {['American Indian or Alaska Native', 'Asian', 'Black or African American', 'Hispanic or Latino', 'Middle Eastern or North African', 'Native Hawaiian or Pacific Islander', 'White', 'More than one', 'Prefer not to say'].map(o => <option key={o}>{o}</option>)}
                </select></div>
            </div>
            {err && <div className="small" style={{ color: 'var(--danger)', marginTop: 10 }}>{err}</div>}
          </Section>

          <Section icon={<ShieldPlus size={14} />} title={<>Current diagnosis <span className="req" style={{ color: 'var(--danger)' }}>*</span></>} sub="Choose one. If you have a diagnosis, you can type it in.">
            <Chips options={diagnoses} value={p.diagnoses} onToggle={v => set({ diagnoses: toggle(p.diagnoses.filter(d => d !== 'None / Not diagnosed yet'), v) })} />
            <div className="field" style={{ marginTop: 12 }}>
              <label className="label">Something else? <span className="opt">(As many as you want)</span></label>
              <div className="row">
                <input className="input" placeholder="Type" value={other} onChange={e => setOther(e.target.value)} />
                <button className="btn btn-primary btn-sm" onClick={() => { if (other.trim()) { set({ diagnoses: [...p.diagnoses, other.trim()] }); setOther('') } }}><Plus size={13} />Add</button>
              </div>
            </div>
            {p.diagnoses.filter(d => !diagnoses.includes(d) && d !== 'None / Not diagnosed yet').length > 0 && (
              <div className="row wrap" style={{ marginTop: 10, gap: 6 }}>
                {p.diagnoses.filter(d => !diagnoses.includes(d) && d !== 'None / Not diagnosed yet').map(d => (
                  <span key={d} className="chip on">{d}<X size={12} onClick={() => set({ diagnoses: p.diagnoses.filter(x => x !== d) })} /></span>
                ))}
              </div>
            )}
            <div style={{ borderTop: '1px solid var(--line)', marginTop: 14, paddingTop: 12 }}>
              <button className={'chip' + (p.diagnoses.includes('None / Not diagnosed yet') ? ' on' : '')}
                onClick={() => set({ diagnoses: p.diagnoses.includes('None / Not diagnosed yet') ? [] : ['None / Not diagnosed yet'] })}>None / Not diagnosed yet</button>
            </div>
          </Section>

          <Section icon={<Smile size={14} />} title="What have you noticed lately?" sub="Tap anything this sounds familiar. There are no wrong answers and you can skip this step.">
            <div className="stack" style={{ gap: 14 }}>
              {groups.map(([g, opts]) => (
                <div key={g} className="stack" style={{ gap: 8 }}>
                  <div className="small" style={{ fontWeight: 500 }}>{g}</div>
                  <Chips options={opts} value={p.noticed} onToggle={v => { const on = !p.noticed.includes(v); set({ noticed: toggle(p.noticed, v) }); setLastNoticed(on && !v.startsWith('Nothing') ? v : null) }} />
                  {lastNoticed && opts.includes(lastNoticed) && (
                    <div className="card-muted stack" style={{ gap: 8 }}>
                      <div className="tiny" style={{ fontWeight: 500 }}>How often does “{lastNoticed}” happen?</div>
                      <div className="grid-2">
                        {(['often', 'sometimes'] as const).map(o => (
                          <button key={o} className={'option-card' + (p.noticedOften[lastNoticed] === o ? ' on' : '')}
                            onClick={() => set({ noticedOften: { ...p.noticedOften, [lastNoticed]: o } })}>
                            <span className="radio" />
                            <span><b style={{ fontWeight: 500 }}>{o === 'often' ? 'Often' : 'Sometimes'}</b><br /><span className="tiny muted">{o === 'often' ? 'Most days, or nearly all the time' : 'Now and then, not every day'}</span></span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
              <button className="btn btn-outline btn-sm" style={{ alignSelf: 'center' }} onClick={() => setShowAll(!showAll)}>
                {showAll ? <>Show less options <ChevronUp size={13} /></> : <>Show more options <ChevronDown size={13} /></>}</button>
              <div className="field">
                <label className="label">Something else?</label>
                <div className="row">
                  <input className="input" placeholder="Type anything else you’ve noticed.(add multiple)" value={noticedOther} onChange={e => setNoticedOther(e.target.value)} />
                  <button className="btn btn-primary btn-sm" onClick={() => { if (noticedOther.trim()) { set({ noticed: [...p.noticed, noticedOther.trim()] }); setNoticedOther('') } }}><Plus size={13} />Add</button>
                </div>
              </div>
            </div>
          </Section>

          <Section icon={<Stethoscope size={14} />} title="Care team" sub="Who’s helping with your care right now? Pick a role, then add their name.">
            <Chips single options={careRoles} value={p.careTeamRoles} onToggle={v => set({ careTeamRoles: [v] })} />
            <div style={{ marginTop: 10 }}><button className={'chip' + (p.careTeamRoles.includes('None right now') ? ' on' : '')} onClick={() => set({ careTeamRoles: ['None right now'] })}>None right now</button></div>
            {p.careTeamRoles.length > 0 && !p.careTeamRoles.includes('None right now') && (
              <div className="row" style={{ marginTop: 12 }}>
                <input className="input" placeholder="Name" value={care.name} onChange={e => setCare({ ...care, name: e.target.value })} />
                <input className="input" placeholder="How often do you meet. (e.g., monthly)" value={care.often} onChange={e => setCare({ ...care, often: e.target.value })} />
                <button className="btn btn-primary btn-sm" onClick={() => { if (care.name.trim()) { setCareList([...careList, { role: p.careTeamRoles[0]!, ...care }]); setCare({ name: '', often: '' }) } }}><Plus size={13} />Add</button>
              </div>
            )}
            {careList.map((c, i) => <div key={i} className="card-muted small" style={{ marginTop: 8 }}><b style={{ fontWeight: 500 }}>{c.name}</b> · {c.role}{c.often && ` · ${c.often}`}</div>)}
          </Section>

          <Section icon={<Pill size={14} />} title="Medicine" sub="Add each medicine you are taking now. Skip any detail you’re not sure of. (Add multiple)">
            {!noMed && (
              <div className="row">
                <input className="input" placeholder="Medicine name" value={med.name} onChange={e => setMed({ ...med, name: e.target.value })} />
                <input className="input" placeholder="Dose" value={med.dose} onChange={e => setMed({ ...med, dose: e.target.value })} />
                <select className="select" value={med.often} onChange={e => setMed({ ...med, often: e.target.value })}>
                  <option value="">How often</option>{['Once a day', 'Twice a day', 'Three times a day', 'Weekly', 'As needed'].map(o => <option key={o}>{o}</option>)}</select>
                <select className="select" value={med.form} onChange={e => setMed({ ...med, form: e.target.value })}>
                  <option value="">Form</option>{['Tablet', 'Capsule', 'Liquid', 'Injection', 'Patch'].map(o => <option key={o}>{o}</option>)}</select>
                <button className="btn btn-primary btn-sm" onClick={() => { if (med.name.trim()) { set({ medicines: [...p.medicines, med] }); setMed({ name: '', dose: '', often: '', form: '' }) } }}><Plus size={13} />Add</button>
              </div>
            )}
            {p.medicines.map((m, i) => <div key={i} className="card-muted small between" style={{ marginTop: 8 }}><span><b style={{ fontWeight: 500 }}>{m.name}</b> {m.dose} · {m.often} · {m.form}</span><Trash2 size={14} style={{ cursor: 'pointer' }} onClick={() => set({ medicines: p.medicines.filter((_, j) => j !== i) })} /></div>)}
            <div style={{ marginTop: 10 }}><button className={'chip' + (noMed ? ' on' : '')} onClick={() => setNoMed(!noMed)}>Not taking any right now</button></div>
          </Section>

          <Section icon={<Droplet size={14} />} title="Current substance use" sub="Anything you use, including alcohol, cannabis, or nicotine. This helps your care team and there’s no judgment.">
            <div className="row" style={{ gap: 8 }}>
              <button className={'chip' + (p.substanceUse === 'none' ? ' on' : '')} onClick={() => set({ substanceUse: p.substanceUse === 'none' ? '' : 'none' })}>None</button>
              <button className={'chip' + (p.substanceUse === 'prefer-not' ? ' on' : '')} onClick={() => set({ substanceUse: p.substanceUse === 'prefer-not' ? '' : 'prefer-not' })}>Prefer not to say</button>
            </div>
            {p.substanceUse === '' && (
              <div className="stack" style={{ gap: 10, marginTop: 12 }}>
                <div className="field"><label className="label">Substance type</label>
                  <select className="select"><option>choose one</option>{['Alcohol', 'Cannabis', 'Nicotine', 'Stimulants', 'Opioids', 'Other'].map(o => <option key={o}>{o}</option>)}</select></div>
                <div className="grid-3">
                  <div className="field"><label className="label">Frequency</label><input className="input" placeholder="e.g; Daily" /></div>
                  <div className="field"><label className="label">How much (in units)</label><input className="input" placeholder="e.g; 2" /></div>
                  <div className="field"><label className="label">How is it taken</label><input className="input" placeholder="e.g; Smoke" /></div>
                </div>
                <div className="field"><label className="label">Effects</label><textarea className="textarea" placeholder="How does it affect you?" maxLength={500} /></div>
                <button className="btn btn-primary btn-block btn-sm"><Plus size={13} />Add substance</button>
              </div>
            )}
          </Section>

          <Section icon={<House size={14} />} title="Living situation" sub="This helps us understand the support around you.">
            <div className="grid-2">
              {livingOptions.map(o => (
                <button key={o} className={'option-card' + (p.living === o ? ' on' : '')} onClick={() => set({ living: o })}><span className="radio" />{o}</button>
              ))}
            </div>
          </Section>

          <Section icon={<ShieldPlus size={14} />} title={<>Insurance <span className="opt muted" style={{ fontWeight: 400 }}>(optional)</span></>} sub="Tell us about your insurance coverage.">
            <button className={'chip' + (noInsurance ? ' on' : '')} onClick={() => setNoInsurance(!noInsurance)}>No insurance/ Not sure</button>
            {!noInsurance && (
              <div className="stack" style={{ gap: 10, marginTop: 12 }}>
                <div className="field"><label className="label">Insurance type</label>
                  <select className="select" value={p.insuranceType} onChange={e => set({ insuranceType: e.target.value })}>
                    <option value="">Select insurance type</option>{['Private / employer', 'Medicaid', 'Medicare', 'Marketplace', 'Other'].map(o => <option key={o}>{o}</option>)}</select></div>
                <div className="grid-2">
                  <div className="field"><label className="label">Plan name<span className="opt">(optional)</span></label>
                    <input className="input" placeholder="Name" value={p.insurancePlan} onChange={e => set({ insurancePlan: e.target.value })} /></div>
                  <div className="field"><label className="label">Covered under<span className="opt">(optional)</span></label>
                    <div className="seg" style={{ height: 36 }}>
                      {['Myself', 'Under family plan'].map(o => <button key={o} className={p.coveredUnder === o ? 'on' : ''} style={p.coveredUnder === o ? { background: 'var(--sage)', color: '#fff' } : undefined} onClick={() => set({ coveredUnder: o })}>{o}</button>)}
                    </div></div>
                </div>
              </div>
            )}
          </Section>

          <FooterBar note="Auto-saved just now · Fields marked * are needed to continue" onNext={save} />
        </div>
      </div>
    </div>
  )
}

/* ---------- Step 2: Care circle ---------- */

/** Rings map from the Figma "Care circle" card: you in the middle, contributors solid, members dashed. */
export function CircleMap({ name, contribs, members }: { name: string; contribs: string[]; members: string[] }) {
  const place = (list: string[], r: number, off: number) => list.map((n, i) => {
    const a = off + (i * 2 * Math.PI) / Math.max(list.length, 1)
    return { n, x: 120 + r * Math.sin(a), y: 120 - r * Math.cos(a) }
  })
  return (
    <svg viewBox="0 0 240 240" className="circle-map" role="img" aria-label={`${name} with ${contribs.length} contributors and ${members.length} members`}>
      <circle cx="120" cy="120" r="112" fill="none" stroke="#8a6fd6" strokeDasharray="4 4" />
      <circle cx="120" cy="120" r="74" fill="none" stroke="#4c6c61" />
      <circle cx="120" cy="120" r="50" fill="#e3eee9" />
      <circle cx="120" cy="120" r="42" fill="#cfe1d9" />
      <circle cx="120" cy="120" r="35" fill="#e3f1ea" stroke="#fff" strokeWidth="3" />
      <text x="120" y="124" textAnchor="middle" fontSize="10" fontWeight="600" fill="#00081f">{name.length > 12 ? name.slice(0, 11) + '…' : name}</text>
      {place(members, 112, Math.PI / 8).map((p, i) => <g key={'m' + i}><circle cx={p.x} cy={p.y} r="11" fill="#fff" stroke="#8a6fd6" strokeDasharray="3 2" /><text x={p.x} y={p.y + 3.5} textAnchor="middle" fontSize="9" fill="#5d47a8">{p.n[0]?.toUpperCase()}</text></g>)}
      {place(contribs, 74, 0).map((p, i) => <g key={'c' + i}><circle cx={p.x} cy={p.y} r="13" fill="#b9d4c9" stroke="#fff" strokeWidth="2" /><text x={p.x} y={p.y + 3.5} textAnchor="middle" fontSize="10" fontWeight="600" fill="#2d4039">{p.n[0]?.toUpperCase()}</text></g>)}
    </svg>
  )
}

/** Invite contributors and list circle members. Shared by onboarding and Profile › Care circle. */
export function CircleEditor() {
  const { state, update } = useStore()
  const [adding, setAdding] = useState<null | 'contrib' | 'member'>(null)
  const [form, setForm] = useState({ name: '', rel: '', email: '' })
  const name = state.profile.firstName || state.account?.name.split(' ')[0] || 'You'
  const contribs = state.circle.filter(c => c.kind === 'contrib'), members = state.circle.filter(c => c.kind === 'member')
  const remove = (id: string) => update(s => ({ ...s, circle: s.circle.filter(c => c.id !== id) }))
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())
  return (
    <div className="cc-grid">
      <div className="stack" style={{ gap: 16 }}>
        <div className="cc-info">
          <div className="card"><span className="icon-tile"><Users size={15} /></span><div><b>Contributors <em>(up to 3)</em></b><p>Full access. They can journal, see everything you see, and help track alongside you.</p></div></div>
          <div className="card"><span className="icon-tile purple"><Users size={15} /></span><div><b>Care circle members <em>(up to 15)</em></b><p>Listed as part of the care circle, so everyone knows who’s involved, without their own login.</p></div></div>
        </div>
        <div className="card stack" style={{ gap: 14, padding: 18 }}>
          <div className="h-lg">Care circle</div>
          <div className="grid-2">
            {([['Contributors', contribs.length, 3], ['Care circle member', members.length, 15]] as const).map(([l, n, max]) => (
              <div key={l}><div className="between small"><span>{l}</span><span className="tiny">{n} of {max}</span></div><div className="cc-bar"><span style={{ width: `${(n / max) * 100}%` }} /></div></div>
            ))}
          </div>
          {(['contrib', 'member'] as const).map(kind => {
            const list = kind === 'contrib' ? contribs : members, max = kind === 'contrib' ? 3 : 15
            return (
              <div key={kind} className="stack" style={{ gap: 8 }}>
                <div className="small muted">{kind === 'contrib' ? 'Contributors' : 'Care circle members'} ({list.length}/{max})</div>
                {list.map(c => (
                  <div key={c.id} className={'cc-row ' + kind}>
                    <div className="row"><span className="avatar" style={{ background: kind === 'contrib' ? 'var(--sage-100)' : '#ece7fa' }}>{c.name[0]?.toUpperCase()}</span>
                      <div><div className="small" style={{ fontWeight: 500 }}>{c.name}</div><div className="tiny muted">{c.rel}{c.email ? ` · ${c.email}` : ''}</div></div></div>
                    <div className="row">{kind === 'contrib' && <span className="badge badge-sage">Invited</span>}
                      <button className="icon-btn" onClick={() => remove(c.id)} aria-label={`Remove ${c.name}`}><Trash2 size={14} /></button></div>
                  </div>
                ))}
                {list.length < max && <div className={'cc-row ' + kind}>
                  <span className="row" style={{ fontWeight: 500 }}><Users size={16} />{kind === 'contrib' ? 'Invite Contributors' : 'Invite care circle member'}</span>
                  <button className={'btn btn-sm ' + (kind === 'contrib' ? 'btn-primary' : 'btn-outline')} style={{ minWidth: 100 }} onClick={() => { setForm({ name: '', rel: '', email: '' }); setAdding(kind) }}><Plus size={13} />Add</button>
                </div>}
              </div>
            )
          })}
        </div>
      </div>
      <div className="stack" style={{ gap: 16 }}>
        <div className="cc-help"><b>How to read the map</b><p>Solid circles are contributors. They have their own login and can help track.</p><p>Dashed circles are care circle members. They are listed so everyone knows who is involved.</p></div>
        <div className="card stack" style={{ gap: 12, padding: 18 }}>
          <div className="h-md">Care circle</div>
          <CircleMap name={name} contribs={contribs.map(c => c.name)} members={members.map(c => c.name)} />
          <div className="row tiny" style={{ justifyContent: 'center', gap: 16 }}><span className="row" style={{ gap: 6 }}><i className="cc-dot" />Collaborator</span><span className="row" style={{ gap: 6 }}><i className="cc-dot dashed" />Care circle member</span></div>
          <div className="tiny" style={{ textAlign: 'center' }}>{name} is at the center with their support network around them.</div>
        </div>
      </div>
      {adding && (
        <Modal title={adding === 'contrib' ? 'Add Collaborator' : 'Add care circle member'} sub={adding === 'contrib' ? 'They’ll get an invite by email.' : 'Listed for your records. They don’t get a login.'} onClose={() => setAdding(null)} width={436}>
          <div className="field"><label className="label">Name</label><input className="input" placeholder="e.g; Maya" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
          <div className="field"><label className="label">Relationship</label><input className="input" placeholder="e.g; Mom" value={form.rel} onChange={e => setForm({ ...form, rel: e.target.value })} /></div>
          {adding === 'contrib' && <div className="field"><label className="label">Email</label><input className="input" type="email" placeholder="Enter their email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-outline btn-sm" onClick={() => setAdding(null)}>Cancel</button>
            <button className="btn btn-primary btn-sm" disabled={!form.name.trim() || (adding === 'contrib' && !emailOk)} onClick={() => {
              update(s => ({ ...s, circle: [...s.circle, { id: uid(), kind: adding, name: form.name.trim(), rel: form.rel.trim() || 'Friend', email: adding === 'contrib' ? form.email.trim() : undefined }] }))
              setAdding(null)
            }}>{adding === 'contrib' ? 'Send invite' : 'Add'}</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

export function CareCircleStep() {
  const { state } = useStore()
  const nav = useNavigate()
  const unlocked = isUnlocked(state.plan, 'circle')
  const name = state.profile.firstName || 'Alex'
  if (unlocked) return (
    <div className="ob">
      <div className="stack" style={{ gap: 12, maxWidth: 1360, margin: '0 auto' }}>
        <StepHeader step={1} title="Your care circle" sub="Having people around you can help. Invite the people who support you." />
        <CircleEditor />
        <FooterBar onBack={() => nav('/onboarding/basics')} onSkip={() => nav('/onboarding/life')} onNext={() => nav('/onboarding/life')} />
      </div>
    </div>
  )
  return (
    <div className="ob">
      <div className="ob-split">
        <div className="ob-art">
          <h2>Build your support circle</h2>
          <img src={circleArt} alt="" style={{ width: '100%', maxWidth: 460 }} />
          <p style={{ fontSize: 14 }}>You don’t have to do this alone. Add the people who help.</p>
        </div>
        <div className="stack" style={{ gap: 12 }}>
          <StepHeader step={1} title="Your care circle" sub="Having people around you can help. Please upgrade your plan to use this feature." />
          <div className="card between">
            <div className="stack" style={{ gap: 8, maxWidth: 300 }}>
              <span className="badge badge-gold" style={{ alignSelf: 'flex-start' }}><Crown size={11} />Available with Bridge</span>
              <div className="h-lg">People in your circle</div>
              <div className="tiny muted">You’re at the center. Invite up to 3 people to add check-ins. Everyone else, like a doctor, an uncle, or a friend, can be listed for your records. They don’t get a login.</div>
            </div>
            <div className="stack" style={{ alignItems: 'center', gap: 6, width: 150 }}>
              <CircleMap name={name} contribs={[]} members={[]} />
            </div>
          </div>
          <button className="btn btn-gold btn-block" onClick={() => nav('/onboarding/plan')}>See plans <ChevronRight size={14} /></button>
          <div className="card between" style={{ padding: '12px 14px' }}>
            <button className="btn btn-ghost btn-sm" onClick={() => nav('/onboarding/basics')}><ArrowLeft size={14} />Back</button>
            <button className="btn btn-primary btn-sm" onClick={() => nav('/onboarding/life')}>Skip for now <ChevronRight size={14} /></button>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------- Step 3: Life journey ---------- */

const chapters = [
  { id: 'growing', icon: <Baby size={13} />, title: 'Growing up', sub: 'Who were you then? Who was around you? What did you enjoy? What was hard?', ph: 'Where you grew up, who was around, what kind of person you were ...' },
  { id: 'school', icon: <School size={13} />, title: 'School years', sub: 'What life was like, then and any key events on a short timeline.', ph: 'What school was like, friends, what you liked, where you did well, where did you struggle...' },
  { id: 'adult', icon: <Briefcase size={13} />, title: 'Becoming an adult', sub: 'What life was like, then and any key events on a short timeline.', ph: 'Work, moving out, relationships, big changes…' },
  { id: 'lately', icon: <Sun size={13} />, title: 'Lately', sub: 'What life was like, then and any key events on a short timeline.', ph: 'What life is like now…' },
]
const aboutPrompts = ['I\'m really good at…', 'I\'ve always wanted to…', 'What makes me happy is…', 'What I do myself to feel better…', 'What others do that helps…']

/** Life chapters, "About you" and key life events. Shared by onboarding and Profile › Life. Saves when you leave a box. */
export function LifeEditor() {
  const { state, update } = useStore()
  const [text, setText] = useState<Record<string, string>>(state.lifeChapters)
  const [open, setOpen] = useState({ chapters: true, about: true })
  const [eventFor, setEventFor] = useState<string | null>(null)
  const lifeEvents = state.timeline.filter(e => e.kind === 'life')
  const save = () => update(s => s.lifeChapters === text ? s : ({ ...s, lifeChapters: text }))
  return (
    <div className="rg" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 360px', gap: 12, alignItems: 'start' }} onBlur={save}>
      <div className="stack" style={{ gap: 12 }}>
        <Section icon={<Activity size={14} />} title="Life chapters" sub="Early years, school years, coming of age, and lately."
          right={<button className="icon-btn" onClick={() => setOpen({ ...open, chapters: !open.chapters })} aria-label="Show or hide life chapters">{open.chapters ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</button>}>
          {open.chapters && <div className="stack" style={{ gap: 12 }}>
            {chapters.map(c => (
              <div key={c.id} className="card-muted stack" style={{ gap: 8 }}>
                <div><div className="small" style={{ fontWeight: 600 }}>{c.title}</div><div className="tiny muted">{c.sub}</div></div>
                <CharArea value={text[c.id] ?? ''} onChange={v => setText({ ...text, [c.id]: v })} placeholder={c.ph} />
                <button className="link small row" style={{ fontWeight: 500 }} onClick={() => setEventFor(c.title)}><Plus size={12} />Add a key event</button>
              </div>
            ))}
          </div>}
        </Section>
        <Section icon={<Sparkles size={14} />} title="About you" sub="A few sentences in ordinary words. Skip any card."
          right={<button className="icon-btn" onClick={() => setOpen({ ...open, about: !open.about })} aria-label="Show or hide about you">{open.about ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</button>}>
          {open.about && <div className="stack" style={{ gap: 12 }}>
            {aboutPrompts.map(pr => (
              <div key={pr} className="card-muted"><CharArea value={text[pr] ?? ''} onChange={v => setText({ ...text, [pr]: v })} placeholder={pr} /></div>
            ))}
          </div>}
        </Section>
      </div>
      <div className="card" style={{ minHeight: 200 }}>
        <div className="h-sm" style={{ marginBottom: 12 }}>Key events</div>
        {lifeEvents.length === 0 ? <div className="tiny muted" style={{ textAlign: 'center', padding: 24 }}>No events added here</div>
          : lifeEvents.map(e => <div key={e.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}><div className="small" style={{ fontWeight: 500 }}>{e.title}</div><div className="tiny muted">{e.type} · {e.start}</div></div>)}
      </div>
      {eventFor && <EventModal kind="life" chapter={eventFor} onClose={() => setEventFor(null)} />}
    </div>
  )
}

export function LifeStep() {
  const nav = useNavigate()
  return (
    <div className="ob">
      <div className="stack" style={{ gap: 12, maxWidth: 1360, margin: '0 auto' }}>
        <StepHeader step={2} title="Add your life journey" sub="Share the events that shaped you. For each chapter, tell us what life was like, what you enjoyed, and what was hard. Optional, and you can come back anytime." />
        <LifeEditor />
        <div style={{ maxWidth: 'calc(100% - 372px)' }}><FooterBar onBack={() => nav('/onboarding/care-circle')} onSkip={() => nav('/onboarding/health')} onNext={() => nav('/onboarding/health')} /></div>
      </div>
    </div>
  )
}

/* ---------- Step 4: Health journey ---------- */

export const healthEventTypes = ['Diagnosed', 'Started new medication', 'Medication change', 'Hospital stay', 'Therapy started', 'Crisis', 'Symptoms began', 'Other']
const days = Array.from({ length: 31 }, (_, i) => String(i + 1))
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const years = Array.from({ length: 60 }, (_, i) => String(new Date().getFullYear() - i))

/** Splits "15 October 2026", "October 2026" or "2026" into its parts. */
function dateParts(v?: string) {
  const p = (v ?? '').split(' ').filter(Boolean)
  const y = p.find(x => /^\d{4}$/.test(x)) ?? '', m = p.find(x => months.includes(x)) ?? '', d = p.find(x => /^\d{1,2}$/.test(x)) ?? ''
  return { d, m, y }
}

export function TimelineForm({ kind, onAdd, chapter, initial }: { kind: 'health' | 'life'; onAdd: (e: TimelineEvent) => void; chapter?: string; initial?: TimelineEvent }) {
  const blank = { type: '', title: '', sd: '', sm: '', sy: '', ed: '', em: '', ey: '', ongoing: false, details: '' }
  const start = dateParts(initial?.start), end = dateParts(initial?.end)
  const [f, setF] = useState(initial ? { type: initial.type, title: initial.title, sd: start.d, sm: start.m, sy: start.y, ed: end.d, em: end.m, ey: end.y, ongoing: !!initial.ongoing, details: initial.details ?? '' } : blank)
  const [err, setErr] = useState('')
  const set = (p: Partial<typeof blank>) => setF({ ...f, ...p })
  const add = () => {
    if (!f.type && kind === 'health') return setErr('Pick what kind of event this was.')
    if (!f.sy) return setErr('Add at least the year it started.')
    onAdd({ id: initial?.id ?? uid(), kind, type: f.type || chapter || 'Life event', title: f.title || f.type || 'Key event',
      start: [f.sm && f.sd, f.sm, f.sy].filter(Boolean).join(' '), end: f.ongoing ? undefined : [f.em && f.ed, f.em, f.ey].filter(Boolean).join(' ') || undefined, ongoing: f.ongoing, details: f.details })
    setF(blank); setErr('')
  }
  const DateRow = ({ prefix }: { prefix: 's' | 'e' }) => (
    <div className="grid-3">
      <div className="field"><label className="label">Day<span className="opt">(optional)</span></label>
        <select className="select" value={f[`${prefix}d`]} onChange={e => set({ [`${prefix}d`]: e.target.value })}><option value="">e.g.,15</option>{days.map(d => <option key={d}>{d}</option>)}</select></div>
      <div className="field"><label className="label">Month<span className="opt">(optional)</span></label>
        <select className="select" value={f[`${prefix}m`]} onChange={e => set({ [`${prefix}m`]: e.target.value })}><option value="">e.g.,March</option>{months.map(d => <option key={d}>{d}</option>)}</select></div>
      <div className="field"><label className="label">Year <span className="req">*</span></label>
        <select className="select" value={f[`${prefix}y`]} onChange={e => set({ [`${prefix}y`]: e.target.value })}><option value="">e.g.,2001</option>{years.map(d => <option key={d}>{d}</option>)}</select></div>
    </div>
  )
  return (
    <div className="stack" style={{ gap: 12 }}>
      {kind === 'health' && (
        <div className="field"><label className="label" style={{ fontSize: 13 }}>What kind of event <span className="req">*</span></label>
          <select className="select" value={f.type} onChange={e => set({ type: e.target.value })}><option value="">Select an event</option>{healthEventTypes.map(t => <option key={t}>{t}</option>)}</select></div>
      )}
      <div className="field"><label className="label" style={{ fontSize: 13 }}>What happened?</label>
        <input className="input" placeholder={kind === 'health' ? 'e.g., Started new medication, First therapy session' : 'e.g., Moved to a new city'} value={f.title} onChange={e => set({ title: e.target.value })} /></div>
      <div className="label" style={{ fontSize: 13 }}>When did it start?<span className="req">*</span></div>
      {DateRow({ prefix: 's' })}
      {!f.ongoing && <><div className="label" style={{ fontSize: 13 }}>When did it end?</div>{DateRow({ prefix: 'e' })}</>}
      <label className="check" style={{ fontSize: 13 }}><input type="checkbox" checked={f.ongoing} onChange={e => set({ ongoing: e.target.checked })} />Still ongoing</label>
      <div style={{ borderTop: '1px solid var(--line)' }} />
      <div className="field"><label className="label" style={{ fontSize: 13 }}>Details</label>
        <CharArea value={f.details} onChange={v => set({ details: v })} placeholder="Anything that would help someone understand what happened." /></div>
      {err && <div className="small" style={{ color: 'var(--danger)' }}>{err}</div>}
      <button className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-end' }} onClick={add}>{initial ? 'Save changes' : <><Plus size={13} />Add to Timeline</>}</button>
    </div>
  )
}

export function EventModal({ kind, chapter, event, onClose }: { kind: 'health' | 'life'; chapter?: string; event?: TimelineEvent; onClose: () => void }) {
  const { update } = useStore()
  const what = kind === 'health' ? 'health event' : `key event${chapter ? ` · ${chapter}` : ''}`
  return (
    <Modal title={event ? `Edit ${what}` : `Add a ${what}`} sub="Add as little or as much as you like." onClose={onClose} width={560}>
      <TimelineForm kind={kind} chapter={chapter} initial={event} onAdd={e => {
        update(s => ({ ...s, timeline: event ? s.timeline.map(x => x.id === e.id ? e : x) : [...s.timeline, e] })); onClose()
      }} />
      {event && <button className="link small" style={{ color: 'var(--danger)', alignSelf: 'flex-start' }}
        onClick={() => { update(s => ({ ...s, timeline: s.timeline.filter(x => x.id !== event.id) })); onClose() }}>Delete this moment</button>}
    </Modal>
  )
}

export function HealthStep() {
  const { state, update } = useStore()
  const nav = useNavigate()
  const [done, setDone] = useState(false)
  const events = state.timeline.filter(e => e.kind === 'health')
  const finish = () => { update(s => ({ ...s, onboarded: true, signedIn: true })); setDone(true) }
  return (
    <div className="ob">
      <div className="stack" style={{ gap: 12, maxWidth: 1360, margin: '0 auto' }}>
        <StepHeader step={3} title="Add your Health Journey" sub="Add the health moments you remember, like when changes began, a diagnosis, or a hospital stay. Rough dates are fine. This step is optional." />
        <div className="rg" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 360px', gap: 12, alignItems: 'start' }}>
          <div className="stack" style={{ gap: 12 }}>
            <Section icon={<Activity size={14} />} title="Add a Timeline" sub="A moment in the health story. Add as little or as much as you like.">
              <TimelineForm kind="health" onAdd={e => update(s => ({ ...s, timeline: [...s.timeline, e] }))} />
            </Section>
            <FooterBar onBack={() => nav('/onboarding/life')} onSkip={finish} onNext={finish} />
          </div>
          <div className="card">
            <div className="h-md" style={{ marginBottom: 12 }}>Key events</div>
            {events.length === 0 ? <div className="tiny muted" style={{ textAlign: 'center', padding: 24 }}>No events added yet</div> : events.map(e => (
              <div key={e.id} className="between" style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
                <div><div className="small" style={{ fontWeight: 500 }}>{e.type}</div><div className="tiny muted">{e.title} · {e.start}{e.ongoing ? ' – ongoing' : e.end ? ` – ${e.end}` : ''}</div></div>
                <div className="row">
                  <Pencil size={14} />
                  <Trash2 size={14} style={{ cursor: 'pointer' }} onClick={() => update(s => ({ ...s, timeline: s.timeline.filter(x => x.id !== e.id) }))} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      {done && (
        <Modal title="" onClose={() => nav('/app')} width={398}>
          <div className="stack" style={{ alignItems: 'center', gap: 10, textAlign: 'center', paddingBottom: 10 }}>
            <CircleCheck size={56} color="var(--sage)" />
            <div className="h-lg">Profile completed</div>
            <div className="small muted">Profile onboarding completed successfully.</div>
            <button className="btn btn-primary" onClick={() => nav('/app')}>Go to home <ArrowRight size={14} /></button>
          </div>
        </Modal>
      )}
    </div>
  )
}
