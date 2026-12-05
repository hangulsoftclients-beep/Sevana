import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Pencil, X, Trash2, Check, MessageSquareText, Circle, Contrast, CircleCheck, CalendarDays, ImagePlus, PenLine, Target } from 'lucide-react'
import goalsArt from '../assets/illustrations/goals.png'
import journalArt from '../assets/illustrations/journal.png'
import { PageHead } from '../components/Layout'
import { Modal, Seg, Upgrade, useToast } from '../components/ui'
import { fromISO, isUnlocked, longDate, todayISO, uid, useStore, type Goal, type JournalEntry } from '../store'

function Gauge({ pct }: { pct: number | null }) {
  const ticks = 22
  return (
    <svg width="170" height="100" viewBox="0 0 170 100">
      <path d="M15 90 A70 70 0 0 1 155 90" fill="none" stroke="#d6e8e0" strokeWidth="12" strokeLinecap="round" />
      {pct !== null && <path d="M15 90 A70 70 0 0 1 155 90" fill="none" stroke="var(--sage)" strokeWidth="12" strokeLinecap="round" pathLength={100} strokeDasharray={`${pct} 100`} />}
      {Array.from({ length: ticks }).map((_, i) => {
        const a = Math.PI - (i / (ticks - 1)) * Math.PI
        const x1 = 85 + Math.cos(a) * 50, y1 = 90 - Math.sin(a) * 50, x2 = 85 + Math.cos(a) * 40, y2 = 90 - Math.sin(a) * 40
        const on = pct !== null && i / (ticks - 1) <= pct / 100
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={on ? 'var(--sage)' : '#d6e8e0'} strokeWidth="3" strokeLinecap="round" />
      })}
      {pct !== null && <text x="85" y="88" textAnchor="middle" fontSize="16" fontWeight="500" fill="#00081f">{Math.round(pct)}%</text>}
    </svg>
  )
}

function GoodGoals() {
  return (
    <div className="card stack" style={{ gap: 8 }}>
      <div className="h-sm">Good goals are</div>
      {['Small enough to try today', 'About you, not someone else', 'Easy to notice when it happens'].map(t => <div key={t} className="row tiny"><Check size={12} />{t}</div>)}
    </div>
  )
}

export function Goals() {
  const { state, update } = useStore()
  const [tab, setTab] = useState<'active' | 'inactive'>('active')
  const [editing, setEditing] = useState<Goal | null>(null)
  const [form, setForm] = useState({ title: '', detail: '' })
  if (!isUnlocked(state.plan, 'goals')) return (<><PageHead title="Goals" sub="Self-care and recovery goals for you, not values, and not a plan for someone else." /><Upgrade art={goalsArt} feature="Goals" /></>)

  const active = state.goals.filter(g => g.status === 'active')
  const inactive = state.goals.filter(g => g.status === 'inactive')
  const list = tab === 'active' ? active : inactive
  const linked = (g: Goal) => state.journal.filter(j => j.goals[g.id]).length
  const week = state.journal.filter(j => fromISO(j.date) >= new Date(Date.now() - 7 * 864e5))
  const marks = week.flatMap(j => Object.values(j.goals))
  const pct = marks.length ? (marks.filter(m => m === 'done').length + marks.filter(m => m === 'some').length * 0.5) / marks.length * 100 : null
  const openNew = () => { setForm({ title: '', detail: '' }); setEditing({ id: '', title: '', detail: '', status: 'active', createdAt: '' }) }
  const saveGoal = () => {
    if (!editing) return
    if (editing.id) update(s => ({ ...s, goals: s.goals.map(g => g.id === editing.id ? { ...g, ...form } : g) }))
    else update(s => ({ ...s, goals: [...s.goals, { id: uid(), ...form, status: 'active', createdAt: todayISO() }] }))
    setEditing(null)
  }

  return (
    <>
      <PageHead title="Goals" sub="Self-care and recovery goals for you, not values, and not a plan for someone else. Tag journal entries and Check-in when they relate." />
      <Seg value={tab} onChange={setTab} options={[{ value: 'active', label: `Active (${active.length}/5)` }, { value: 'inactive', label: `Inactive (${inactive.length})` }]} />
      <div className="rg" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 350px', gap: 16, alignItems: 'start', flex: 1 }}>
        <div className="card stack" style={{ gap: 14, minHeight: 520 }}>
          {tab === 'active' && <button className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-end' }} disabled={active.length >= 5} onClick={openNew}><Plus size={14} />New goal</button>}
          {list.length === 0 ? (
            <div className="stack" style={{ alignItems: 'center', textAlign: 'center', gap: 8, margin: 'auto', maxWidth: 520 }}>
              <img src={goalsArt} alt="" width={200} />
              <div className="h-md">{tab === 'active' ? 'Start with one goal' : 'Nothing here yet'}</div>
              <p className="small muted">{tab === 'active' ? 'These are yours: rest, recovery, showing up for treatment, finding an hour of quiet. Not values, and not a scorecard for someone else. You can keep up to five active.' : 'Goals you mark done or pause appear here.'}</p>
            </div>
          ) : list.map(g => (
            <div key={g.id} className="stack" style={{ background: '#eef3f1', borderRadius: 14, padding: 16, gap: 6 }}>
              <div className="between" style={{ alignItems: 'flex-start' }}>
                <div><div style={{ fontSize: 17, fontWeight: 600 }}>{g.title}</div><div className="tiny">{g.detail}</div></div>
                <span className="badge" style={{ background: '#fff', color: 'var(--sage)' }}>{g.status === 'active' ? 'Active' : 'Done'}</span>
              </div>
              {linked(g)
                ? <div className="tiny"><b style={{ color: 'var(--sage)' }}>{linked(g)} journal {linked(g) === 1 ? 'entry' : 'entries'}</b> {linked(g) === 1 ? 'is' : 'are'} connected to this goal.</div>
                : <>
                  <div className="tiny">No journal entries or Check-in are connected yet. Tag one when it relates to this goal.</div>
                  <div className="row tiny" style={{ background: '#fff', borderRadius: 10, padding: '10px 12px', marginTop: 4 }}><MessageSquareText size={14} />Try connecting a journal entry or Daily Check-in the next time this goal shows up in your day.</div>
                </>}
              <div className="row" style={{ marginTop: 8 }}>
                <button className="btn btn-primary btn-sm" onClick={() => { setForm({ title: g.title, detail: g.detail }); setEditing(g) }}><Pencil size={13} />Edit</button>
                <button className="btn btn-outline btn-sm" onClick={() => update(s => ({ ...s, goals: s.goals.map(x => x.id === g.id ? { ...x, status: x.status === 'active' ? 'inactive' : 'active' } : x) }))}>
                  {g.status === 'active' ? <><X size={13} />Done</> : <><Check size={13} />Make active</>}</button>
                <button className="btn btn-outline btn-sm" onClick={() => update(s => ({ ...s, goals: s.goals.filter(x => x.id !== g.id) }))}><Trash2 size={13} />Delete</button>
              </div>
            </div>
          ))}
        </div>
        <div className="stack" style={{ gap: 16 }}>
          <div className="card stack" style={{ alignItems: 'stretch', gap: 10, minHeight: 210 }}>
            <div className="h-md">Goal progress</div>
            <div style={{ display: 'grid', placeItems: 'center' }}><Gauge pct={pct} /></div>
            {active.map(g => {
              const m = week.map(j => j.goals[g.id]).filter(Boolean)
              const done = m.filter(x => x === 'done').length
              return <div key={g.id} className="between tiny"><span className="muted">{g.title}</span><b style={{ fontWeight: 500 }}>{m.length ? `${done} / ${m.length} days` : 'Not done yet'}</b></div>
            })}
          </div>
          <GoodGoals />
        </div>
      </div>
      {editing && (
        <Modal title={editing.id ? 'Edit goal' : 'New goal'} sub="Keep it small and about you." onClose={() => setEditing(null)}>
          <div className="field"><label className="label">Goal</label><input className="input" placeholder="e.g; Find one hour of rest each day" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
          <div className="field"><label className="label">A little more <span className="opt">(optional)</span></label><input className="input" placeholder="e.g; A quiet hour with no screens." value={form.detail} onChange={e => setForm({ ...form, detail: e.target.value })} /></div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-outline btn-sm" onClick={() => setEditing(null)}>Cancel</button>
            <button className="btn btn-primary btn-sm" disabled={!form.title.trim()} onClick={saveGoal}>Save goal</button>
          </div>
        </Modal>
      )}
    </>
  )
}

const prompts = ['Where are you today?', 'What are you carrying?', 'What do you want?']

export function Journal() {
  const { state, update } = useStore()
  const nav = useNavigate()
  const toast = useToast()
  const [draft, setDraft] = useState<JournalEntry | null>(null)
  const [tab, setTab] = useState<'write' | 'pic'>('write')
  if (!isUnlocked(state.plan, 'journal')) return (<><PageHead title="Journals" sub="Where are you today? What are you carrying? What do you want?" /><Upgrade art={journalArt} feature="Journal" /></>)

  const active = state.goals.filter(g => g.status === 'active')
  const start = (date = todayISO(), text = '') => setDraft(state.journal.find(j => j.date === date) ?? { id: uid(), date, text, goals: {} })
  const saved = draft && state.journal.some(j => j.id === draft.id)
  const save = () => {
    if (!draft) return
    update(s => ({ ...s, journal: saved ? s.journal.map(j => j.id === draft.id ? draft : j) : [draft, ...s.journal] }))
    toast.show('Journal saved')
  }
  const entries = [...state.journal].sort((a, b) => b.date.localeCompare(a.date))
  const statusBtn = (gid: string, v: 'not-yet' | 'some' | 'done', label: string, icon: React.ReactNode, color: string) => {
    const on = draft?.goals[gid] === v
    return (
      <button key={v} onClick={() => draft && setDraft({ ...draft, goals: { ...draft.goals, [gid]: v } })}
        className="stack" style={{ width: 56, height: 54, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 10, fontSize: 11, border: `1px solid ${on ? color : 'var(--line)'}`, background: on ? `${color}18` : '#fff', color: on ? color : 'var(--ink-2)' }}>
        {icon}{label}
      </button>
    )
  }

  return (
    <>
      <PageHead title="Journals" sub="Where are you today? What are you carrying? What do you want?" />
      <div className="rg" style={{ display: 'grid', gridTemplateColumns: '280px minmax(0,1fr)', gap: 16, flex: 1 }}>
        <div className="card stack" style={{ gap: 8 }}>
          <button className="row small" style={{ background: 'none', border: 0, fontWeight: 600, padding: 4 }} onClick={() => start()}><Plus size={14} />New entry</button>
          {entries.length === 0 && !draft && <div className="tiny" style={{ padding: '0 4px' }}>No entries yet.</div>}
          {draft && !saved && <div className="card-muted"><div className="tiny" style={{ fontWeight: 500 }}>{longDate(draft.date)}</div><div className="tiny muted">Unsaved</div></div>}
          {entries.map(j => (
            <button key={j.id} className="card-muted" style={{ textAlign: 'left', border: draft?.id === j.id ? '1px solid var(--sage)' : '1px solid transparent' }} onClick={() => setDraft(j)}>
              <div className="tiny" style={{ fontWeight: 500 }}>{longDate(j.date)}</div>
              <div className="tiny muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{j.text || 'No text'}</div>
            </button>
          ))}
        </div>
        <div className="card" style={{ padding: 18 }}>
          {!draft ? (
            <div className="stack" style={{ alignItems: 'center', textAlign: 'center', gap: 8, maxWidth: 520, margin: '80px auto 0' }}>
              <img src={journalArt} alt="" width={210} />
              <div className="h-lg">Your journal</div>
              <p className="small muted">A place entirely yours. Write where you are, what you’re carrying, what you want. No wrong way to show up.</p>
              <div className="row" style={{ margin: '14px 0 20px' }}>
                <button className="btn btn-primary btn-sm" onClick={() => start()}><Plus size={13} />Write today’s entry</button>
                <label className="btn btn-outline btn-sm" style={{ position: 'relative' }}><Plus size={13} />Write for another day
                  <input type="date" max={todayISO()} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} onChange={e => e.target.value && start(e.target.value)} /></label>
              </div>
              <div className="tiny" style={{ fontWeight: 600 }}>Need a starting point?</div>
              {prompts.map(p => <button key={p} className="card-muted row small" style={{ width: '100%', maxWidth: 380, border: 0, gap: 10 }} onClick={() => start(todayISO(), p + ' ')}><PenLine size={13} />{p}</button>)}
            </div>
          ) : (
            <div className="stack" style={{ gap: 14 }}>
              <div className="between">
                <div>
                  <div className="row" style={{ gap: 8 }}><div className="h-lg">{longDate(draft.date)}</div>
                    <label style={{ position: 'relative', display: 'flex' }}><CalendarDays size={16} />
                      <input type="date" max={todayISO()} value={draft.date} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} onChange={e => e.target.value && setDraft({ ...draft, date: e.target.value })} /></label></div>
                  <div className="tiny muted">You can change this date if needed.</div>
                </div>
                <button className="btn btn-primary btn-sm" onClick={save}>Save journal</button>
              </div>
              <Seg style={{ width: '100%', maxWidth: 270 }} value={tab} onChange={setTab} options={[{ value: 'write', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><PenLine size={13} />Write</span> }, { value: 'pic', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><ImagePlus size={13} />Attach picture</span> }]} />
              {tab === 'write'
                ? <textarea value={draft.text} onChange={e => setDraft({ ...draft, text: e.target.value })} placeholder="Where are you today? What are you carrying?" style={{ minHeight: 200, background: '#f7f7f7', border: 0, borderRadius: 10, padding: 12, fontSize: 12, outline: 'none', resize: 'vertical' }} />
                : <label className="stack" style={{ minHeight: 200, background: '#f7f7f7', borderRadius: 10, alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer' }}><ImagePlus size={22} color="var(--sage)" /><span className="small muted">Click to attach a picture</span><input type="file" accept="image/*" hidden /></label>}
              <div className="between" style={{ marginTop: 4 }}>
                <div><div className="small" style={{ fontWeight: 600 }}>Goals</div><div className="tiny muted">Tag how your goals went today</div></div>
                <button className="btn btn-primary btn-sm" onClick={() => nav('/app/goals')}><Plus size={13} />Add goal</button>
              </div>
              {active.length === 0 && <div className="card-muted tiny muted">No active goals yet. Add one to tag it here.</div>}
              {active.map(g => (
                <div key={g.id} className="between" style={{ background: '#f7f7f7', borderRadius: 12, padding: '10px 12px' }}>
                  <div className="row" style={{ gap: 12 }}>
                    <span className="icon-tile" style={{ width: 32, height: 32 }}><Target size={15} /></span>
                    <div><div className="small" style={{ fontWeight: 500 }}>{g.title}</div><div className="tiny muted">{g.detail || 'Daily'}</div></div>
                  </div>
                  <div className="row" style={{ gap: 8, borderLeft: '1px solid var(--line)', paddingLeft: 10 }}>
                    {statusBtn(g.id, 'not-yet', 'Not Yet', <Circle size={16} />, '#545a69')}
                    {statusBtn(g.id, 'some', 'Some', <Contrast size={16} />, '#e0b23a')}
                    {statusBtn(g.id, 'done', 'Done', <CircleCheck size={16} />, '#2ba56e')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {toast.node}
    </>
  )
}

