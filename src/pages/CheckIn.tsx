import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { PageHead } from '../components/Layout'
import { Seg, Modal, useToast } from '../components/ui'
import { fromISO, isUnlocked, longDate, toISO, todayISO, useStore, type CheckIn as CI, type CustomItem } from '../store'

/* Icons exported from Figma (Daily Check-in, node 1536:84250). */
const icons = import.meta.glob('../assets/checkin/*.svg', { eager: true, import: 'default' }) as Record<string, string>
const ic = (name: string) => icons[`../assets/checkin/${name}.svg`]!

type Q = { key: keyof CI; icon: string; title: string; sub: string; color: string; options: string[] }
const Q = (key: keyof CI, title: string, sub: string, color: string, options: string[]): Q => ({ key, icon: key as string, title, sub, color, options })
const questions: Q[] = [
  Q('mood', 'Mood', 'How is your mood been today?', '#e8a33d', ['Very low', 'Low', 'Steady', 'Elevated', 'Very elevated']),
  Q('energy', 'Energy', 'How is your energy?', '#f08a24', ['Very low', 'Low', 'Okay', 'High', 'Charged']),
  Q('engagement', 'Engagement', 'Did you start anything by your own?', '#1fa7a0', ['Not at all', 'A little', 'A lot']),
  Q('appetite', 'Appetite', 'How much did you eat?', '#e9715a', ['Less', 'Normal', 'More']),
  Q('irritability', 'Irritability and agitation', 'How irritable or agitated were you?', '#d9534f', ['Not at all', 'A little', 'Somewhat', 'Quite', 'Very']),
  Q('activity', 'Physical activity', 'How active were you?', '#3fae72', ['None', 'Light', 'Moderate', 'Hard']),
  Q('calm', 'Anxious or calm', 'How did you seem?', '#8a6fd6', ['Very anxious', 'On edge', 'Mixed', 'Calm', 'Very calm']),
  Q('meaningful', 'Something that mattered to them', 'Did you do something meaningful?', '#d9608c', ['No', 'A little', 'A lot']),
]
const notables: [string, string][] = [
  ['Appointment', '#4b8b74'], ['Crisis', '#d9534f'], ['Hospitalization', '#8a6fd6'], ['Positive Timeline', '#3fae72'],
  ['Any meetings', '#c4c461'], ['Legal issue', '#e39a2d'], ['Social activity', '#73848c'], ['Other', '#6b9888'],
]
const medStates = [['taken', 'Taken'], ['partial', 'Partial'], ['none', 'None taken']] as const
const trackables = ['Mood & affect', 'Sleep', 'Medication', 'Energy', 'Food', 'Anger', 'Regulation', 'Activity', 'Purpose', 'Engagement', 'Anxiety']

function QHead({ icon, color, title, sub, small }: { icon: string; color: string; title: string; sub: string; small?: boolean }) {
  return (
    <div className={'ci-qhead' + (small ? ' small' : '')}>
      <span className="ci-tile" style={{ background: color, boxShadow: small ? undefined : `0 4px 6px ${color}59` }}><img src={ic(icon)} alt="" /></span>
      <div><h3>{title}</h3><p>{sub}</p></div>
    </div>
  )
}

function Scale({ q, value, onChange }: { q: Q; value?: number; onChange: (v: number) => void }) {
  return (
    <div className="ci-opts" style={{ gridTemplateColumns: `repeat(${q.options.length}, minmax(0,1fr))` }}>
      {q.options.map((o, i) => (
        <button key={o} className={value === i + 1 ? 'on' : ''} style={value === i + 1 ? { borderColor: q.color, background: `${q.color}14` } : undefined}
          onClick={() => onChange(i + 1)} aria-pressed={value === i + 1}>
          <img src={ic(`${q.icon}-${i + 1}`)} alt="" className={q.key === 'mood' ? 'face' : ''} />
          <span>{o}</span>
        </button>
      ))}
    </div>
  )
}

/* Sleep dial: the ring is a 24-hour clock, the arc starts at the top. Drag the handle or use − / +. */
function SleepDial({ hours, onChange }: { hours: number; onChange: (h: number) => void }) {
  const size = 165, c = size / 2, r = 71.85, w = 21.47
  const ref = useRef<SVGSVGElement>(null)
  const a = (Math.min(hours, 24) / 24) * 2 * Math.PI
  const pt = (t: number) => [c + r * Math.sin(t), c - r * Math.cos(t)] as const
  const [ex, ey] = pt(a)
  const arc = hours >= 24 ? `M ${c} ${c - r} A ${r} ${r} 0 1 1 ${c - 0.01} ${c - r}` : `M ${c} ${c - r} A ${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${ex} ${ey}`
  const fromPointer = (e: React.PointerEvent) => {
    const b = ref.current!.getBoundingClientRect()
    let t = Math.atan2(e.clientX - b.left - b.width / 2, -(e.clientY - b.top - b.height / 2))
    if (t < 0) t += 2 * Math.PI
    onChange(Math.round((t / (2 * Math.PI)) * 48) / 2)
  }
  return (
    <div className="ci-sleep">
      <svg ref={ref} width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="slider" aria-label="Hours of sleep" aria-valuemin={0} aria-valuemax={24} aria-valuenow={hours}
        onPointerDown={e => { (e.target as Element).setPointerCapture?.(e.pointerId); fromPointer(e) }}
        onPointerMove={e => { if (e.buttons) fromPointer(e) }}>
        <circle cx={c} cy={c} r={r} fill="none" stroke="#f2f2f2" strokeWidth={w} />
        {hours > 0 && <path d={arc} fill="none" stroke="#6b9888" strokeWidth={w} />}
        <circle cx={c} cy={c - r} r={w / 2} fill="#6b9888" />
        <circle cx={ex} cy={ey} r={11.3} fill="#fff" stroke="#6b9888" strokeWidth={3.48} />
        <text x={c} y={c + 8} textAnchor="middle" fontSize="41.7" fontWeight="500" fill="#242626">{hours}</text>
        <text x={c} y={c + 30} textAnchor="middle" fontSize="12.2" fontWeight="500" fill="#595c5c">hours</text>
      </svg>
      <div className="ci-sleep-ctl">
        <button onClick={() => onChange(Math.max(0, hours - 0.5))} aria-label="Less sleep">−</button>
        <span>Tap + or − to set hours (add hours)</span>
        <button onClick={() => onChange(Math.min(24, hours + 0.5))} aria-label="More sleep">+</button>
      </div>
    </div>
  )
}

function Calendar({ selected, onSelect, marked, onUpload }: { selected: string; onSelect: (d: string) => void; marked: Set<string>; onUpload: () => void }) {
  const [cursor, setCursor] = useState(() => { const d = fromISO(selected); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const cells = useMemo(() => {
    const start = new Date(cursor); start.setDate(1 - cursor.getDay())
    const weeks = Math.ceil((cursor.getDay() + new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate()) / 7)
    return Array.from({ length: weeks * 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d })
  }, [cursor])
  const today = todayISO()
  return (
    <div className="ci-side">
      <div className="ci-cal-head">
        <b>{fromISO(selected).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</b>
        <div>
          <button onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} aria-label="Previous month"><img src={ic('cal-prev')} alt="" style={{ transform: 'rotate(180deg)' }} /></button>
          <button className="bare" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} aria-label="Next month"><img src={ic('cal-next')} alt="" /></button>
        </div>
      </div>
      <div className="ci-cal">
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
      <div className="ci-legend">
        <span><i style={{ background: '#6b9888' }} />Your entry</span>
        <span><i style={{ background: '#cba23a' }} />Multiple</span>
        <span><i style={{ background: '#b53e3e' }} />Differ</span>
      </div>
      <button className="ci-upload" onClick={onUpload}><img src={ic('upload')} alt="" />Upload Check-in</button>
    </div>
  )
}

export default function CheckIn() {
  const { state, update } = useStore()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'quick' ? 'quick' : 'structured'
  const setTab = (t: string) => setParams(t === 'structured' ? {} : { tab: t }, { replace: true })
  const [date, setDate] = useState(todayISO())
  const blank: CI = { date, notable: [], sleep: 7 }
  const [entry, setEntry] = useState<CI>(state.checkins[date] ?? blank)
  const [editing, setEditing] = useState<number | null>(null) // index of a custom item, or -1 for a new one
  const [draft, setDraft] = useState({ name: '', type: 'yesno' as CustomItem['type'], options: '' })
  const [trackOpen, setTrackOpen] = useState(false)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [dirty, setDirty] = useState(false)
  const [, tick] = useState(0)
  const set = (p: Partial<CI>) => { setEntry({ ...entry, ...p }); setDirty(true) }
  const commit = () => update(s => ({ ...s, checkins: { ...s.checkins, [date]: { ...entry, date } } }))
  const pick = (d: string) => { if (dirty) commit(); setDate(d); setEntry(state.checkins[d] ?? { date: d, notable: [], sleep: 7 }); setSavedAt(null); setDirty(false) }
  const save = () => { commit(); setDirty(false); setSavedAt(Date.now()); toast.show('Check-in saved') }
  // Auto-save: every change is stored (and synced to the backend) a moment after you stop typing.
  useEffect(() => {
    if (!dirty) return
    const t = setTimeout(() => { commit(); setDirty(false); setSavedAt(Date.now()) }, 900)
    return () => clearTimeout(t)
  }, [entry, dirty]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 30000); return () => clearInterval(t) }, [])
  // Save anything still pending if you leave the page right after a change.
  const pending = useRef({ dirty, entry, date })
  pending.current = { dirty, entry, date }
  useEffect(() => () => {
    const p = pending.current
    if (p.dirty) update(s => ({ ...s, checkins: { ...s.checkins, [p.date]: { ...p.entry, date: p.date } } }))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const custom = state.prefs.customItems
  const setCustomItems = (items: CustomItem[]) => update(s => ({ ...s, prefs: { ...s.prefs, customItems: items } }))
  const canCustom = isUnlocked(state.plan, 'goals')
  const medNames = state.profile.medicines.filter(m => !m.stopped).map(m => m.name).filter(Boolean)
  const meds = entry.meds?.length ? entry.meds : ['']
  const marked = new Set(Object.keys(state.checkins))
  const exists = !!state.checkins[date]
  const soon = () => toast.show('Adding images is coming soon')
  const openEditor = (i: number) => {
    const c = custom[i]
    setDraft(c ? { name: c.name, type: c.type, options: c.options.join(', ') } : { name: '', type: 'yesno', options: '' })
    setEditing(i)
  }
  const saveDraft = () => {
    const item: CustomItem = { name: draft.name.trim(), type: draft.type, options: draft.options.split(',').map(s => s.trim()).filter(Boolean) }
    setCustomItems(editing === -1 || editing === null ? [...custom, item] : custom.map((c, j) => j === editing ? item : c))
    setEditing(null)
  }
  const savedLabel = dirty ? 'Saving…'
    : savedAt ? (Date.now() - savedAt < 60000 ? 'Auto-saved just now' : `Auto-saved ${Math.round((Date.now() - savedAt) / 60000)} min ago`)
    : exists ? 'Saved' : 'Changes save automatically'
  let n = 0

  return (
    <>
      <PageHead title="Daily check-in" sub="Pick any past date to view or add an Daily Check-in." />
      <div className="ci-layout">
        <div className="ci-main">
          <section className="ci-section">
            <div className="ci-top">
              <div>
                <h2>{longDate(date)}</h2>
                <p>{exists ? 'You already checked in for this day. You can update it.' : 'Fill In this data to record your observation.'}</p>
              </div>
              <button className="ci-pill" onClick={() => setTrackOpen(true)}><img src={ic('setting-4')} alt="" />What matters in your day</button>
            </div>
            <div className="ci-tabs" role="tablist">
              <button role="tab" aria-selected={tab === 'structured'} className={tab === 'structured' ? 'on' : ''} onClick={() => setTab('structured')}><img src={ic('task')} alt="" />Daily snapshot</button>
              <button role="tab" aria-selected={tab === 'quick'} className={tab === 'quick' ? 'on' : ''} onClick={() => setTab('quick')}><img src={ic('loading')} alt="" />Quick note</button>
            </div>

            {tab === 'quick' ? (
              <div className="ci-quick">
                <div className="ci-label"><img src={ic('edit-2')} alt="" />NOTES</div>
                <div className="ci-note big">
                  <textarea maxLength={100} value={entry.quickNote ?? ''} onChange={e => set({ quickNote: e.target.value })}
                    placeholder="Anything else worth capturing, free text, no structure required…" />
                  <span>{(entry.quickNote ?? '').length ? `${(entry.quickNote ?? '').length}/100` : '100 Char Max'}</span>
                </div>
                <button className="ci-addimg" onClick={soon}><img src={ic('image')} alt="" />Add Image</button>
              </div>
            ) : (
              <div className="ci-qs">
                {[questions[0]!, null, ...questions.slice(1)].map(q => q ? (
                  <div className="ci-card" key={q.key}>
                    <QHead icon={q.icon} color={q.color} title={`${++n}. ${q.title}`} sub={q.sub} />
                    <Scale q={q} value={entry[q.key] as number | undefined} onChange={v => set({ [q.key]: v } as Partial<CI>)} />
                  </div>
                ) : (
                  <div className="ci-card" key="sleep">
                    <QHead icon="sleep" color="#6b9888" title={`${++n}. Sleep`} sub="How many hours did you sleep?" />
                    <SleepDial hours={entry.sleep ?? 7} onChange={h => set({ sleep: h })} />
                  </div>
                ))}

                <div className="ci-card">
                  <QHead icon="medication" color="#3c8dd9" title="Medication" sub="Did you take any medication?" />
                  <div className="ci-meds">
                    <label>Medicine taken</label>
                    {meds.map((m, i) => (
                      <div className="ci-select" key={i}>
                        <select value={m} onChange={e => set({ meds: meds.map((x, j) => j === i ? e.target.value : x) })}>
                          <option value="">Select medicine(s)</option>
                          {medNames.map(nm => <option key={nm}>{nm}</option>)}
                        </select>
                        <img src={ic('chevron')} alt="" />
                      </div>
                    ))}
                    {!medNames.length && <p className="ci-hint">Add your medicines in <Link to="/app/care?tab=medicine">Care → Medicine</Link> to pick them here.</p>}
                  </div>
                  <div className="ci-opts" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
                    {medStates.map(([v, l], i) => {
                      const color = ['#3fae72', '#e39a2d', '#d9534f'][i]!
                      return (
                        <button key={v} className={entry.medication === v ? 'on' : ''} style={entry.medication === v ? { borderColor: color, background: `${color}14` } : undefined}
                          onClick={() => set({ medication: v })} aria-pressed={entry.medication === v}>
                          <img src={ic(`medication-${i + 1}`)} alt="" /><span>{l}</span>
                        </button>
                      )
                    })}
                  </div>
                  <textarea className="ci-area" placeholder="Any side effects or notes about today’s medication? (optional)" value={entry.medNote ?? ''} onChange={e => set({ medNote: e.target.value })} />
                  <button className="ci-addmed" onClick={() => set({ meds: [...meds, ''] })}><img src={ic('plus')} alt="" />Add another medicine</button>
                </div>

                <div className="ci-card">
                  <div className="ci-own-head">
                    <QHead icon="custom" color="#8a6fd6" title="Your own" sub={`${custom.length} custom`} small />
                    {canCustom
                      ? <button className="ci-add" onClick={() => openEditor(-1)}>+ Add</button>
                      : <span className="badge badge-gold"><Lock size={9} />Pathway</span>}
                  </div>
                  {!canCustom && <p className="ci-hint" style={{ marginTop: 12 }}>Add your own check-in items, like “Coffee taken”, with the Pathway plan.</p>}
                  {custom.map((c, i) => {
                    const val = entry.custom?.[c.name]
                    const choose = (o: string) => set({ custom: { ...(entry.custom ?? {}), [c.name]: o } })
                    return (
                      <div className="ci-own" key={i}>
                        <div className="ci-own-row">
                          <b>{c.name}</b><span className="ci-custom">Custom</span>
                          <span className="grow" />
                          <button onClick={() => openEditor(i)} aria-label={`Edit ${c.name}`}><img src={ic('edit')} alt="" /></button>
                          <button onClick={() => setCustomItems(custom.filter((_, j) => j !== i))} aria-label={`Delete ${c.name}`}><img src={ic('trash')} alt="" /></button>
                        </div>
                        {c.type === 'yesno' ? (
                          <div className="ci-yesno">
                            {['Yes', 'No'].map(o => <button key={o} className={val === o ? 'on' : ''} onClick={() => choose(o)}>{o}</button>)}
                          </div>
                        ) : c.options.map(o => (
                          <button key={o} className={'ci-check' + (val === o ? ' on' : '')} onClick={() => choose(o)}><i>{val === o ? '✓' : ''}</i>{o}</button>
                        ))}
                      </div>
                    )
                  })}
                </div>

                <div className="ci-card">
                  <QHead icon="notable" color="#e39a2d" title="Anything notable" sub="Tap any that happened and add note. Skip if none." />
                  <div className="ci-chips">
                    {notables.map(([t, color]) => {
                      const on = entry.notable.includes(t)
                      return (
                        <button key={t} className={on ? 'on' : ''} aria-pressed={on}
                          onClick={() => set({ notable: on ? entry.notable.filter(x => x !== t) : [...entry.notable, t] })}>
                          <i style={{ background: on ? '#fff' : color }} />{t}
                        </button>
                      )
                    })}
                  </div>
                  <div className="ci-note">
                    <textarea maxLength={500} placeholder="Write event details…" value={entry.notableNote ?? ''} onChange={e => set({ notableNote: e.target.value })} />
                    <span>{(entry.notableNote ?? '').length ? `${(entry.notableNote ?? '').length}/500` : '500 Char'}</span>
                  </div>
                  <button className="ci-addimg" onClick={soon}><img src={ic('image')} alt="" />Add Image</button>
                </div>
              </div>
            )}
          </section>
          <div className="ci-footer">
            <span>{savedLabel}</span>
            <button onClick={save} disabled={!dirty && !!savedAt}>Save</button>
          </div>
        </div>

        <div className="ci-aside">
          <Calendar selected={date} onSelect={pick} marked={marked} onUpload={() => toast.show('Uploading check-ins is coming soon')} />
          <div className="ci-side">
            <div className="ci-persp">
              <b>Different perspectives</b>
              <p>No data to compare for this date</p>
              <b>Patterns noticed</b>
              <p>{marked.size >= 7 ? 'Your first pattern is ready in Insights.' : 'Log a few more Check-in to see patterns'}</p>
            </div>
          </div>
        </div>
      </div>
      {trackOpen && (
        <Modal title="What’s tracked" sub="Choose what matters in your day. You can change this anytime." onClose={() => setTrackOpen(false)} width={436}>
          <div className="row wrap" style={{ gap: 8 }}>{trackables.map(t => <span key={t} className="chip on">{t}</span>)}</div>
          <button className="btn btn-primary" onClick={() => setTrackOpen(false)}>Done</button>
        </Modal>
      )}
      {editing !== null && (
        <Modal title={editing === -1 ? 'Add your own item' : 'Edit your item'} sub="Something you want to track each day." onClose={() => setEditing(null)} width={436}>
          <div className="field"><label className="label">Name</label><input className="input" placeholder="e.g; Coffee taken" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></div>
          <Seg value={draft.type} onChange={v => setDraft({ ...draft, type: v })} options={[{ value: 'yesno', label: 'Yes / No' }, { value: 'options', label: 'Choices' }]} />
          {draft.type === 'options' && <div className="field"><label className="label">Choices (comma separated)</label><input className="input" placeholder="coffee, tea" value={draft.options} onChange={e => setDraft({ ...draft, options: e.target.value })} /></div>}
          <button className="btn btn-primary" disabled={!draft.name.trim() || (draft.type === 'options' && !draft.options.trim())} onClick={saveDraft}>{editing === -1 ? 'Add' : 'Save'}</button>
        </Modal>
      )}
      {toast.node}
    </>
  )
}
