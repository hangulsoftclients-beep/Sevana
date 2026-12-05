import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Smile, Moon, Zap, Star, Utensils, Flame, Footprints, Wind, Heart, Pill, Plus, Minus, ListChecks, Loader, SlidersHorizontal,
  ChevronLeft, ChevronRight, Upload, PenLine, ImagePlus, Check, X, Sparkles, Pencil, Trash2, Lock,
} from 'lucide-react'
import { PageHead } from '../components/Layout'
import { Seg, Modal, useToast } from '../components/ui'
import { fromISO, isUnlocked, longDate, toISO, todayISO, useStore, type CheckIn as CI } from '../store'

type Q = { key: keyof CI; title: string; sub: string; color: string; icon: ReactNode; options: string[] }
const questions: Q[] = [
  { key: 'mood', title: 'Mood', sub: 'How is your mood been today?', color: '#F2A93B', icon: <Smile size={16} />, options: ['Very low', 'Low', 'Steady', 'Elevated', 'Very elevated'] },
  { key: 'energy', title: 'Energy', sub: 'How is your energy?', color: '#F28C28', icon: <Zap size={16} />, options: ['Very low', 'Low', 'Okay', 'High', 'Charged'] },
  { key: 'engagement', title: 'Engagement', sub: 'Did you start anything by your own?', color: '#2BA59B', icon: <Star size={16} />, options: ['Not at all', 'A little', 'A lot'] },
  { key: 'appetite', title: 'Appetite', sub: 'How much did you eat?', color: '#EB6B5A', icon: <Utensils size={16} />, options: ['Less', 'Normal', 'More'] },
  { key: 'irritability', title: 'Irritability and agitation', sub: 'How irritable or agitated were you?', color: '#E5484D', icon: <Flame size={16} />, options: ['Not at all', 'A little', 'Somewhat', 'Quite', 'Very'] },
  { key: 'activity', title: 'Physical activity', sub: 'How active were you?', color: '#3BAA6B', icon: <Footprints size={16} />, options: ['None', 'Light', 'Moderate', 'Hard'] },
  { key: 'calm', title: 'Anxious or calm', sub: 'How did you seem?', color: '#8B6CD9', icon: <Wind size={16} />, options: ['Very anxious', 'On edge', 'Mixed', 'Calm', 'Very calm'] },
  { key: 'meaningful', title: 'Something that mattered to them', sub: 'Did you do something meaningful?', color: '#E0609A', icon: <Heart size={16} />, options: ['No', 'A little', 'A lot'] },
]
const notables = ['Appointment', 'Crisis', 'Hospitalization', 'Positive Timeline', 'Any meetings', 'Legal issue', 'Social activity', 'Other']
const trackables = ['Mood & affect', 'Sleep', 'Medication', 'Energy', 'Food', 'Anger', 'Regulation', 'Activity', 'Purpose', 'Engagement', 'Anxiety']

function QCard({ n, title, sub, color, icon, children }: { n: number; title: string; sub: string; color: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="card" style={{ border: '1px solid var(--line)', boxShadow: 'none' }}>
      <div className="row" style={{ gap: 10, marginBottom: 14 }}>
        <span style={{ width: 30, height: 30, borderRadius: 8, background: color, color: '#fff', display: 'grid', placeItems: 'center' }}>{icon}</span>
        <div><div className="small" style={{ fontWeight: 600 }}>{n}. {title}</div><div className="tiny muted">{sub}</div></div>
      </div>
      {children}
    </div>
  )
}

function Scale({ options, value, color, onChange }: { options: string[]; value?: number; color: string; onChange: (v: number) => void }) {
  return (
    <div className="scale" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
      {options.map((o, i) => (
        <button key={o} className={value === i + 1 ? 'on' : ''} style={value === i + 1 ? { color } : undefined} onClick={() => onChange(i + 1)}>
          <span className="dot-ic" style={{ background: value === i + 1 ? color : `${color}22`, color: value === i + 1 ? '#fff' : color }}>
            <svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r={2 + i * (4 / Math.max(1, options.length - 1))} fill="currentColor" opacity=".9" /></svg>
          </span>
          <span style={{ color: 'var(--ink-2)' }}>{o}</span>
        </button>
      ))}
    </div>
  )
}

function SleepDial({ hours, onChange }: { hours: number; onChange: (h: number) => void }) {
  const pct = Math.min(hours / 12, 1)
  const r = 52; const c = 2 * Math.PI * r
  return (
    <div className="stack" style={{ alignItems: 'center', gap: 12 }}>
      <svg width="130" height="130" viewBox="0 0 130 130">
        <circle cx="65" cy="65" r={r} fill="none" stroke="#eef0ef" strokeWidth="12" />
        <circle cx="65" cy="65" r={r} fill="none" stroke="#3E8E83" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} transform="rotate(-90 65 65)" />
        <text x="65" y="66" textAnchor="middle" fontSize="26" fontWeight="600" fill="#00081f">{hours}</text>
        <text x="65" y="84" textAnchor="middle" fontSize="9" fill="#545a69">hours</text>
      </svg>
      <div className="row" style={{ gap: 14 }}>
        <button className="icon-btn" style={{ border: '1px solid var(--line)' }} onClick={() => onChange(Math.max(0, hours - 0.5))} aria-label="Less sleep"><Minus size={14} /></button>
        <span className="tiny muted">Tap + or − to set hours (add hours)</span>
        <button className="icon-btn" style={{ border: '1px solid var(--line)' }} onClick={() => onChange(Math.min(24, hours + 0.5))} aria-label="More sleep"><Plus size={14} /></button>
      </div>
    </div>
  )
}

function Calendar({ selected, onSelect, marked }: { selected: string; onSelect: (d: string) => void; marked: Set<string> }) {
  const [cursor, setCursor] = useState(() => { const d = fromISO(selected); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const cells = useMemo(() => {
    const start = new Date(cursor); start.setDate(1 - cursor.getDay())
    return Array.from({ length: 35 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d })
  }, [cursor])
  const today = todayISO()
  return (
    <div className="card">
      <div className="between" style={{ marginBottom: 12 }}>
        <div className="small" style={{ fontWeight: 600, fontSize: 13 }}>{fromISO(selected).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</div>
        <div className="row" style={{ gap: 4 }}>
          <button className="icon-btn" style={{ width: 24, height: 24, background: '#f1f2f2' }} onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}><ChevronLeft size={13} /></button>
          <button className="icon-btn" style={{ width: 24, height: 24, background: '#f1f2f2' }} onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}><ChevronRight size={13} /></button>
        </div>
      </div>
      <div className="calendar">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <div key={d} className="dow">{d}</div>)}
        {cells.map(d => {
          const iso = toISO(d)
          const future = iso > today
          return (
            <button key={iso} disabled={future} title={future ? 'You can’t check in for a future day' : undefined}
              className={[d.getMonth() !== cursor.getMonth() || future ? 'other' : '', iso === selected ? 'sel' : '', marked.has(iso) ? 'has' : ''].join(' ')}
              onClick={() => onSelect(iso)}>{d.getDate()}</button>
          )
        })}
      </div>
      <div className="row tiny muted" style={{ gap: 12, margin: '12px 0' }}>
        <span className="row" style={{ gap: 4 }}><span style={{ width: 5, height: 5, borderRadius: 9, background: 'var(--sage)' }} />Your entry</span>
        <span className="row" style={{ gap: 4 }}><span style={{ width: 5, height: 5, borderRadius: 9, background: '#e0b23a' }} />Multiple</span>
        <span className="row" style={{ gap: 4 }}><span style={{ width: 5, height: 5, borderRadius: 9, background: 'var(--danger)' }} />Differ</span>
      </div>
      <button className="btn btn-primary btn-block btn-sm"><Upload size={13} />Upload Check-in</button>
    </div>
  )
}

export default function CheckIn() {
  const { state, update } = useStore()
  const toast = useToast()
  const [date, setDate] = useState(todayISO())
  const [tab, setTab] = useState<'snapshot' | 'note'>('snapshot')
  const blank: CI = { date, notable: [], sleep: 7 }
  const [entry, setEntry] = useState<CI>(state.checkins[date] ?? blank)
  const [addingCustom, setAddingCustom] = useState(false)
  const [newCustom, setNewCustom] = useState({ name: '', type: 'yesno' as 'yesno' | 'options', options: '' })
  const [trackOpen, setTrackOpen] = useState(false)
  const [saved, setSaved] = useState(false)
  const [dirty, setDirty] = useState(false)
  const set = (p: Partial<CI>) => { setEntry({ ...entry, ...p }); setSaved(false); setDirty(true) }
  const commit = () => update(s => ({ ...s, checkins: { ...s.checkins, [date]: { ...entry, date } } }))
  const pick = (d: string) => { if (dirty) commit(); setDate(d); setEntry(state.checkins[d] ?? { date: d, notable: [], sleep: 7 }); setSaved(false); setDirty(false) }
  const save = () => { commit(); setDirty(false); setSaved(true); toast.show('Check-in saved') }
  // Auto-save: every change is stored (and synced to the backend) a moment after you stop typing.
  useEffect(() => {
    if (!dirty) return
    const t = setTimeout(() => { commit(); setDirty(false); setSaved(true) }, 900)
    return () => clearTimeout(t)
  }, [entry, dirty]) // eslint-disable-line react-hooks/exhaustive-deps
  // Save anything still pending if you leave the page right after a change.
  const pending = useRef({ dirty, entry, date })
  pending.current = { dirty, entry, date }
  useEffect(() => () => {
    const p = pending.current
    if (p.dirty) update(s => ({ ...s, checkins: { ...s.checkins, [p.date]: { ...p.entry, date: p.date } } }))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const custom = state.prefs.customItems
  const setCustomItems = (items: typeof custom) => update(s => ({ ...s, prefs: { ...s.prefs, customItems: items } }))
  const canCustom = isUnlocked(state.plan, 'goals')
  const medNames = state.profile.medicines.map(m => m.name)
  const marked = new Set(Object.keys(state.checkins))
  let n = 0

  return (
    <>
      <PageHead title="Daily check-in" sub="Pick any past date to view or add an Daily Check-in." />
      <div className="rg" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 270px', gap: 16, alignItems: 'start' }}>
        <div className="stack" style={{ gap: 16 }}>
          <div className="card stack" style={{ gap: 16 }}>
            <div className="between" style={{ alignItems: 'flex-start' }}>
              <div>
                <div className="h-lg">{longDate(date)}</div>
                <div className="tiny muted">{state.checkins[date] ? 'You already checked in for this day. You can update it.' : 'Fill In this data to record your observation.'}</div>
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => setTrackOpen(true)}><SlidersHorizontal size={13} />What matters in your day</button>
            </div>
            <Seg value={tab} onChange={setTab} options={[
              { value: 'snapshot', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><ListChecks size={13} />Daily Snapshot</span> },
              { value: 'note', label: <span className="row" style={{ justifyContent: 'center', gap: 6 }}><Loader size={13} />Quick note</span> },
            ]} />
            {tab === 'note' ? (
              <div className="stack" style={{ gap: 12 }}>
                <div className="row tiny" style={{ fontWeight: 500 }}><PenLine size={13} />NOTES</div>
                <div className="stack" style={{ border: '1px solid var(--line)', borderRadius: 14, padding: 14 }}>
                  <textarea rows={4} maxLength={100} value={entry.quickNote ?? ''} onChange={e => set({ quickNote: e.target.value })}
                    placeholder="Anything else worth capturing, free text, no structure required..." style={{ border: 0, outline: 'none', resize: 'none', fontSize: 13 }} />
                  <div className="char-count">{(entry.quickNote ?? '').length}/100 Char Max</div>
                </div>
                <button className="btn btn-outline" style={{ alignSelf: 'flex-start' }}><ImagePlus size={15} />Add Image</button>
              </div>
            ) : (
              <div className="stack" style={{ gap: 14 }}>
                <QCard n={++n} {...questions[0]!}><Scale options={questions[0]!.options} color={questions[0]!.color} value={entry.mood} onChange={v => set({ mood: v })} /></QCard>
                <QCard n={++n} title="Sleep" sub="How many hours did you sleep?" color="#3E8E83" icon={<Moon size={16} />}>
                  <SleepDial hours={entry.sleep ?? 7} onChange={h => set({ sleep: h })} />
                </QCard>
                {questions.slice(1).map(q => (
                  <QCard n={++n} {...q} key={q.key}>
                    <Scale options={q.options} color={q.color} value={entry[q.key] as number | undefined} onChange={v => set({ [q.key]: v } as Partial<CI>)} />
                  </QCard>
                ))}
                <QCard n={++n} title="Medication" sub="Did you take any medication?" color="#3C7BE0" icon={<Pill size={16} />}>
                  <div className="stack" style={{ gap: 10 }}>
                    <div className="field"><label className="tiny muted">Medicine taken</label>
                      <select className="select"><option>{medNames.length ? medNames.join(', ') : 'Select medicine(s)'}</option></select></div>
                    <div className="grid-3">
                      {([['taken', 'Taken', '#3BAA6B', <Check size={14} />], ['partial', 'Partial', '#E0B23A', <Pill size={14} />], ['none', 'None taken', '#E5484D', <X size={14} />]] as const).map(([v, l, c, ic]) => (
                        <button key={v} className="stack" onClick={() => set({ medication: v })}
                          style={{ alignItems: 'center', gap: 6, padding: '12px 0', borderRadius: 10, border: `1px solid ${entry.medication === v ? c : 'transparent'}`, background: entry.medication === v ? '#fff' : '#f6f7f7', fontSize: 11 }}>
                          <span className="dot-ic" style={{ width: 28, height: 28, borderRadius: 99, background: `${c}22`, color: c, display: 'grid', placeItems: 'center' }}>{ic}</span>{l}
                        </button>
                      ))}
                    </div>
                    <textarea className="textarea" placeholder="Any side effects or notes about today’s medication (optional)" value={entry.medNote ?? ''} onChange={e => set({ medNote: e.target.value })} style={{ minHeight: 70 }} />
                    <button className="link small row" style={{ fontWeight: 500, color: 'var(--ink)' }}><Plus size={13} />Add another medicine</button>
                  </div>
                </QCard>
                <div className="card" style={{ border: '1px solid var(--line)', boxShadow: 'none' }}>
                  <div className="between" style={{ marginBottom: 12 }}>
                    <div className="row" style={{ gap: 10 }}>
                      <span style={{ width: 30, height: 30, borderRadius: 8, background: '#8B6CD9', color: '#fff', display: 'grid', placeItems: 'center' }}><Sparkles size={16} /></span>
                      <div><div className="small" style={{ fontWeight: 600 }}>Your own</div><div className="tiny muted">{custom.length} custom</div></div>
                    </div>
                    {canCustom
                      ? <button className="btn btn-primary btn-sm" onClick={() => setAddingCustom(true)}><Plus size={13} />Add</button>
                      : <span className="badge badge-gold"><Lock size={9} />Pathway</span>}
                  </div>
                  {!canCustom && <div className="tiny muted">Add your own check-in items, like “Coffee taken”, with the Pathway plan.</div>}
                  <div className="stack" style={{ gap: 12 }}>
                    {custom.map((c, i) => (
                      <div key={i} className="stack" style={{ gap: 8 }}>
                        <div className="between"><div className="row small" style={{ fontWeight: 500 }}>{c.name}<span className="badge badge-sage">Custom</span></div>
                          <div className="row"><Pencil size={13} /><Trash2 size={13} color="var(--danger)" style={{ cursor: 'pointer' }} onClick={() => setCustomItems(custom.filter((_, j) => j !== i))} /></div></div>
                        <div className={c.type === 'yesno' ? 'grid-2' : 'stack'} style={{ gap: 8 }}>
                          {(c.type === 'yesno' ? ['Yes', 'No'] : c.options).map(o => (
                            <button key={o} onClick={() => set({ custom: { ...(entry.custom ?? {}), [c.name]: o } })}
                              style={{ height: 34, borderRadius: 8, border: `1px solid ${entry.custom?.[c.name] === o ? '#8B6CD9' : 'transparent'}`, background: entry.custom?.[c.name] === o ? '#f3effc' : '#f6f7f7', fontSize: 12, textAlign: c.type === 'yesno' ? 'center' : 'left', padding: '0 12px' }}>{o}</button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="card" style={{ border: '1px solid var(--line)', boxShadow: 'none' }}>
                  <div className="row" style={{ gap: 10, marginBottom: 12 }}>
                    <span style={{ width: 30, height: 30, borderRadius: 8, background: '#E0B23A', color: '#fff', display: 'grid', placeItems: 'center' }}><Star size={16} /></span>
                    <div><div className="small" style={{ fontWeight: 600 }}>Anything notable</div><div className="tiny muted">Tap any that happened and add note. Skip if none.</div></div>
                  </div>
                  <div className="row wrap" style={{ gap: 8, marginBottom: 12 }}>
                    {notables.map(t => (
                      <button key={t} className={'chip solid' + (entry.notable.includes(t) ? ' on' : '')} style={{ height: 26, fontSize: 11 }}
                        onClick={() => set({ notable: entry.notable.includes(t) ? entry.notable.filter(x => x !== t) : [...entry.notable, t] })}>
                        <span style={{ width: 6, height: 6, borderRadius: 9, background: entry.notable.includes(t) ? '#fff' : 'var(--sage)' }} />{t}</button>
                    ))}
                  </div>
                  <div className="stack" style={{ border: '1px solid var(--line)', borderRadius: 12, padding: 12 }}>
                    <textarea rows={3} maxLength={500} placeholder="Write event details…" value={entry.notableNote ?? ''} onChange={e => set({ notableNote: e.target.value })} style={{ border: 0, outline: 'none', resize: 'none', fontSize: 12 }} />
                    <div className="char-count">500 Char</div>
                  </div>
                  <button className="btn btn-ghost btn-sm" style={{ marginTop: 8 }}><ImagePlus size={14} />Add Image</button>
                </div>
              </div>
            )}
          </div>
          <div className="card between">
            <span className="tiny" style={{ fontWeight: 500 }}>{dirty ? 'Saving…' : saved ? 'Saved' : state.checkins[date] ? 'Saved' : 'Changes save automatically'}</span>
            <button className="btn btn-primary" style={{ minWidth: 200 }} onClick={save}>Save</button>
          </div>
        </div>
        <div className="stack" style={{ gap: 16, position: 'sticky', top: 16 }}>
          <Calendar selected={date} onSelect={pick} marked={marked} />
          <div className="card stack" style={{ gap: 8 }}>
            <div className="tiny" style={{ fontWeight: 500 }}>Different perspectives</div>
            <div className="small" style={{ background: 'var(--info-50)', borderRadius: 10, padding: 10, textAlign: 'center', fontSize: 11 }}>No data to compare for this date</div>
            <div className="tiny" style={{ fontWeight: 500 }}>Patterns noticed</div>
            <div className="small" style={{ background: 'var(--info-50)', borderRadius: 10, padding: 10, textAlign: 'center', fontSize: 11 }}>
              {marked.size >= 7 ? 'Your first pattern is ready in Insights.' : 'Log a few more Check-in to see patterns'}</div>
          </div>
        </div>
      </div>
      {trackOpen && (
        <Modal title="What’s tracked" sub="Choose what matters in your day. You can change this anytime." onClose={() => setTrackOpen(false)} width={436}>
          <div className="row wrap" style={{ gap: 8 }}>{trackables.map(t => <span key={t} className="chip on">{t}</span>)}</div>
          <button className="btn btn-primary" onClick={() => setTrackOpen(false)}>Done</button>
        </Modal>
      )}
      {addingCustom && (
        <Modal title="Add your own item" sub="Something you want to track each day." onClose={() => setAddingCustom(false)} width={436}>
          <div className="field"><label className="label">Name</label><input className="input" placeholder="e.g; Coffee taken" value={newCustom.name} onChange={e => setNewCustom({ ...newCustom, name: e.target.value })} /></div>
          <Seg value={newCustom.type} onChange={v => setNewCustom({ ...newCustom, type: v })} options={[{ value: 'yesno', label: 'Yes / No' }, { value: 'options', label: 'Choices' }]} />
          {newCustom.type === 'options' && <div className="field"><label className="label">Choices (comma separated)</label><input className="input" placeholder="coffee, tea" value={newCustom.options} onChange={e => setNewCustom({ ...newCustom, options: e.target.value })} /></div>}
          <button className="btn btn-primary" disabled={!newCustom.name.trim()} onClick={() => {
            setCustomItems([...custom, { name: newCustom.name.trim(), type: newCustom.type, options: newCustom.options.split(',').map(s => s.trim()).filter(Boolean) }])
            setNewCustom({ name: '', type: 'yesno', options: '' }); setAddingCustom(false)
          }}>Add</button>
        </Modal>
      )}
      {toast.node}
    </>
  )
}
