import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, ChevronUp, ChevronDown, Check } from 'lucide-react'
import { PageHead } from '../components/Layout'
import { Seg } from '../components/ui'
import { Medicines } from './Care'
import { fromISO, isUnlocked, toISO, todayISO, useStore, type CheckIn } from '../store'

/* Insight: Figma 672:28209 (before day 7), 679:34714 (patterns), 2059:502972 (medicine). */

export type Dim = { key: string; label: string; color: string; get: (c: CheckIn) => number | undefined }
/** Every answer mapped onto a 1–5 scale so they can share one chart. */
const scale = (v: number | undefined, n: number) => v === undefined ? undefined : 1 + ((v - 1) * 4) / (n - 1)
export const dims: Dim[] = [
  { key: 'mood', label: 'Mood', color: '#6b9888', get: c => c.mood },
  { key: 'sleep', label: 'Sleep', color: '#e0b23a', get: c => c.sleep === undefined ? undefined : Math.min(5, Math.max(1, c.sleep / 2)) },
  { key: 'appetite', label: 'Appetite', color: '#e9715a', get: c => scale(c.appetite, 3) },
  { key: 'energy', label: 'Energy', color: '#f08a24', get: c => c.energy },
  { key: 'irritability', label: 'Irritability and agitation', color: '#d9534f', get: c => c.irritability },
  { key: 'engagement', label: 'Engagement', color: '#1fa7a0', get: c => scale(c.engagement, 3) },
  { key: 'calm', label: 'Anxious or calm', color: '#8a6fd6', get: c => c.calm },
  { key: 'activity', label: 'Physical Activity', color: '#3fae72', get: c => scale(c.activity, 4) },
  { key: 'medication', label: 'Medication', color: '#3c8dd9', get: c => c.medication === 'taken' ? 5 : c.medication === 'partial' ? 3 : c.medication === 'none' ? 1 : undefined },
  { key: 'meaningful', label: 'Something that matter to them', color: '#d9608c', get: c => scale(c.meaningful, 3) },
]
const periods = [['7', '7 Days'], ['14', '14 Days'], ['30', '1 Month'], ['90', '3 Month'], ['365', '1 Year'], ['all', 'ALL'], ['custom', 'Custom']] as const

/* Things in the day (left) and how you feel (right) for "What seems linked to what". */
type Factor = { label: string; get: (c: CheckIn) => number | undefined }
const factors: Factor[] = [
  { label: 'Sleep', get: c => c.sleep },
  { label: 'Medicine taken', get: c => c.medication ? (c.medication === 'taken' ? 1 : c.medication === 'partial' ? 0.5 : 0) : undefined },
  { label: 'Social time', get: c => c.notable.includes('Social activity') ? 1 : 0 },
  { label: 'Activity', get: c => c.activity },
  { label: 'Something meaningful', get: c => c.meaningful },
  { label: 'Irritability', get: c => c.irritability },
]
const outcomes: Factor[] = [
  { label: 'Mood', get: c => c.mood },
  { label: 'Energy', get: c => c.energy },
  { label: 'Calm', get: c => c.calm },
]

function pearson(pairs: [number, number][]) {
  const n = pairs.length
  if (n < 5) return 0
  const mx = pairs.reduce((s, p) => s + p[0], 0) / n, my = pairs.reduce((s, p) => s + p[1], 0) / n
  let sxy = 0, sxx = 0, syy = 0
  for (const [x, y] of pairs) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2 }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0
}
export const avg = (v: number[]) => v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN

/** Parses timeline dates like "15 October 2026", "October 2026", "2026" or ISO. */
function eventDate(v: string) {
  if (/^\d{4}-\d{2}/.test(v)) return fromISO(v.slice(0, 10).length === 10 ? v.slice(0, 10) : `${v.slice(0, 7)}-01`)
  const d = new Date(/^\d{4}$/.test(v) ? `1 January ${v}` : /^[A-Za-z]/.test(v) ? `1 ${v}` : v)
  return isNaN(+d) ? null : d
}

export type Link = { f: number; o: number; r: number; n: number }
/** Links between things in the day and how you felt, over every check-in (|r| ≥ 0.2, at least 5 days). */
export function linksFor(all: CheckIn[]): Link[] {
  return factors.flatMap((f, fi) => outcomes.map((o, oi) => {
    const pairs = all.map(c => [f.get(c), o.get(c)]).filter((p): p is [number, number] => p[0] !== undefined && p[1] !== undefined)
    return { f: fi, o: oi, r: pearson(pairs), n: pairs.length }
  })).filter(l => Math.abs(l.r) >= 0.2)
}
export type Insight = { kind: 'good' | 'low' | 'trend'; title: string; text: string }
/** Plain-language insights from the links, plus a week-on-week mood change. */
export function insightsFor(links: Link[], checkins: Record<string, CheckIn>): Insight[] {
  const out: Insight[] = [...links].sort((a, b) => Math.abs(b.r) - Math.abs(a.r)).map(l => ({
    kind: l.r > 0 ? 'good' : 'low',
    title: `${factors[l.f]!.label} goes with ${l.r > 0 ? 'better' : 'lower'} ${outcomes[l.o]!.label.toLowerCase()}`,
    text: `Days with ${l.r > 0 ? 'more' : 'less'} ${factors[l.f]!.label.toLowerCase()} tended to have ${l.r > 0 ? 'higher' : 'lower'} ${outcomes[l.o]!.label.toLowerCase()}. Based on ${l.n} days.`,
  }))
  const week = (back: number) => avg(Object.values(checkins).filter(c => {
    const age = (Date.now() - +fromISO(c.date)) / 864e5
    return age >= back * 7 && age < (back + 1) * 7 && c.mood
  }).map(c => c.mood!))
  const w0 = week(0), w1 = week(1)
  if (!isNaN(w0) && !isNaN(w1) && Math.abs(w0 - w1) >= 0.3) out.push({ kind: 'trend', title: `Mood ${w0 > w1 ? 'up' : 'down'} this week`, text: `Average ${w0.toFixed(1)} this week against ${w1.toFixed(1)} the week before.` })
  return out
}

export default function Insights() {
  const { state } = useStore()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'medicine' ? 'medicine' : 'patterns'
  const count = Object.keys(state.checkins).length
  const unlocked = isUnlocked(state.plan, 'insights')
  return (
    <>
      <PageHead title="Insight" sub="Check pattern and medicine insights and how your daily check-ins relate to each other." />
      <Seg value={tab} onChange={t => setParams(t === 'patterns' ? {} : { tab: t }, { replace: true })} options={[{ value: 'patterns', label: 'Patterns' }, { value: 'medicine', label: 'Medicine' }]} />
      {tab === 'medicine' ? <Medicines />
        : count < 7 || !unlocked ? (
          <div className="card grow" style={{ display: 'grid', placeItems: 'center', minHeight: 520 }}>
            <Progress count={count} unlocked={unlocked} onGo={() => nav(count >= 7 ? '/app/settings?tab=plans' : '/app/check-in')} />
          </div>
        ) : <Patterns />}
    </>
  )
}

function Progress({ count, unlocked, onGo }: { count: number; unlocked: boolean; onGo: () => void }) {
  const shown = Math.min(count, 7), r = 50, c = 2 * Math.PI * r
  const a = (shown / 7) * 2 * Math.PI, hx = 60 + r * Math.sin(a), hy = 60 - r * Math.cos(a)
  return (
    <div className="stack" style={{ alignItems: 'center', gap: 10, textAlign: 'center' }}>
      <svg width="170" height="170" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={r} fill="none" stroke="#f2f2f2" strokeWidth="14" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="#6b9888" strokeWidth="14" strokeDasharray={`${(c * shown) / 7} ${c}`} transform="rotate(-90 60 60)" />
        {shown > 0 && shown < 7 && <circle cx={hx} cy={hy} r="6.5" fill="#fff" stroke="#6b9888" strokeWidth="2.5" />}
        <text x="60" y="64" textAnchor="middle" fontSize="28" fontWeight="500" fill="#242626">{shown}</text>
        <text x="60" y="78" textAnchor="middle" fontSize="7" fill="#545a69">of 7 check-ins</text>
      </svg>
      <div className="h-lg">Patterns</div>
      <div className="small muted">{shown} of 7 Daily Check-in entries recorded.</div>
      <div className="row" style={{ gap: 6, marginTop: 14 }}>{Array.from({ length: 7 }).map((_, i) => <span key={i} style={{ width: 38, height: 6, borderRadius: 9, background: i < shown ? '#6b9888' : '#eef0ef' }} />)}</div>
      <div className="between tiny muted" style={{ width: '100%', maxWidth: 290 }}><span>Day 1</span><span>Unlocks at day 7</span></div>
      <div className="tiny" style={{ fontWeight: 500 }}>{count >= 7 && !unlocked ? 'Your first pattern is ready. Upgrade to Pathway to see it.' : 'Log at least 7 days of observation entries to unlock insights and trends. A few lines each day is plenty.'}</div>
      <button className="btn btn-primary btn-sm" onClick={onGo}>{count >= 7 && !unlocked ? 'See plans' : <><Plus size={13} />Start today’s check-in</>}</button>
    </div>
  )
}

function Section({ title, sub, children, extra }: { title: string; sub?: ReactNode; children: ReactNode; extra?: ReactNode }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="card in-sec">
      <div className="between">
        <div><div className="h-md">{title}</div>{sub && <div className="tiny muted">{sub}</div>}</div>
        <div className="row">{extra}<button className="icon-btn" onClick={() => setOpen(!open)} aria-label={open ? `Hide ${title}` : `Show ${title}`}>{open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</button></div>
      </div>
      {open && children}
    </div>
  )
}

function Patterns() {
  const { state } = useStore()
  const name = state.profile.firstName || state.account?.name.split(' ')[0] || 'you'
  const all = Object.values(state.checkins)
  const [period, setPeriod] = useState<string>('14')
  const [custom, setCustom] = useState(() => { const d = new Date(); d.setDate(d.getDate() - 13); return { from: toISO(d), to: todayISO() } })
  const [shown, setShown] = useState<string[]>(['mood', 'sleep'])
  const [marks, setMarks] = useState<string[]>(['life', 'health', 'appt'])

  // Days in the chosen range.
  const days = useMemo(() => {
    const first = all.map(c => c.date).sort()[0] ?? todayISO()
    const from = period === 'custom' ? custom.from : period === 'all' ? first : (() => { const d = new Date(); d.setDate(d.getDate() - (+period - 1)); return toISO(d) })()
    const to = period === 'custom' ? custom.to : todayISO()
    const out: string[] = []
    for (let d = fromISO(from); toISO(d) <= to && out.length < 800; d.setDate(d.getDate() + 1)) out.push(toISO(d))
    return out
  }, [period, custom, all])
  const inRange = days.map(d => state.checkins[d]).filter((c): c is CheckIn => !!c)

  const links = useMemo(() => linksFor(all), [all])
  const insights = insightsFor(links, state.checkins)
  const [more, setMore] = useState(false)

  const moodAvg = avg(inRange.map(c => c.mood).filter((v): v is number => v !== undefined))
  const energyAvg = avg(inRange.map(c => c.energy).filter((v): v is number => v !== undefined))
  const summary = [
    !isNaN(moodAvg) && `Over this period your mood averaged ${moodAvg.toFixed(1)}${!isNaN(energyAvg) ? ` and energy ${energyAvg.toFixed(1)}` : ''} out of 5.`,
    insights[0] && `${insights[0].title}.`,
    `You checked in on ${inRange.length} of ${days.length} days.`,
  ].filter(Boolean).join(' ')

  return (
    <>
      <div className="card in-sec">
        <div className="h-md">Here’s what stands out</div>
        <div className="in-summary">{summary}</div>
      </div>
      <div className="in-two">
        <Section title="Visual history">
          <div className="in-filters">
            <label>Time period</label>
            <div className="in-chips">{periods.map(([v, l]) => <button key={v} className={period === v ? 'on' : ''} onClick={() => setPeriod(v)}>{l}</button>)}</div>
            {period === 'custom' && <div className="row">
              <input className="input" type="date" value={custom.from} max={custom.to} onChange={e => setCustom({ ...custom, from: e.target.value })} />
              <span className="tiny muted">to</span>
              <input className="input" type="date" value={custom.to} min={custom.from} max={todayISO()} onChange={e => setCustom({ ...custom, to: e.target.value })} />
            </div>}
            <label>Observed dimension</label>
            <div className="in-chips">{dims.map(d => {
              const on = shown.includes(d.key)
              return <button key={d.key} className={on ? 'on' : ''} onClick={() => setShown(on ? shown.filter(x => x !== d.key) : [...shown, d.key])}>{on && <Check size={11} />}{d.label}</button>
            })}</div>
            <label>Timeline</label>
            <div className="in-chips">{([['life', 'Life events'], ['health', 'Health events'], ['appt', 'Appointments']] as const).map(([k, l]) => {
              const on = marks.includes(k)
              return <button key={k} className={on ? 'on' : ''} onClick={() => setMarks(on ? marks.filter(x => x !== k) : [...marks, k])}>{on && <Check size={11} />}{l}</button>
            })}</div>
          </div>
          <Chart days={days} dims={dims.filter(d => shown.includes(d.key))} marks={marks} />
          <div className="tiny" style={{ fontWeight: 500, textAlign: 'center' }}>
            Last {days.length} days on a 1–5 scale.{dims.filter(d => shown.includes(d.key)).slice(0, 2).map(d => {
              const a = avg(inRange.map(d.get).filter((v): v is number => v !== undefined))
              return isNaN(a) ? '' : ` ${d.label} average ${a.toFixed(1)}.`
            }).join('')} Gaps show days without a check-in — that’s fine.
          </div>
        </Section>
        <Section title="Other insights" sub={insights.length ? `Showing ${Math.min(insights.length, more ? insights.length : 3)} of ${insights.length}` : undefined}>
          {insights.length === 0 && <div className="small muted">Nothing stands out yet. Insights appear as your check-ins build up.</div>}
          {insights.slice(0, more ? undefined : 3).map((x, i) => (
            <div key={i} className={'in-card ' + x.kind}><b>{x.title}</b><span>{x.text}</span></div>
          ))}
          {insights.length > 3 && <button className="link small" onClick={() => setMore(!more)}>{more ? 'Show less' : 'Show all'}</button>}
        </Section>
      </div>
      <Section title="What seems linked to what" extra={<span className="in-legend"><i className="good" />Green = helps <i className="low" />Gold = weighs down</span>}>
        <Linked links={links} name={name} />
      </Section>
      <Section title="Where perspectives differ" sub={`Days when someone in the circle saw things quite differently from ${name}. Good to talk through.`}>
        <div className="small muted in-summary">No one in your care circle has shared observations yet. When they do, days where you saw things differently will show here.</div>
      </Section>
    </>
  )
}

export function Chart({ days, dims, marks }: { days: string[]; dims: Dim[]; marks: string[] }) {
  const { state } = useStore()
  const W = 760, H = 230, L = 22, R = 10, T = 26, B = 28
  const x = (i: number) => L + (days.length < 2 ? 0 : (i * (W - L - R)) / (days.length - 1))
  const y = (v: number) => T + ((5 - v) * (H - T - B)) / 4
  const idx = new Map(days.map((d, i) => [d, i]))
  // Smooth line through the points of each unbroken run of days.
  const runs = (d: Dim) => {
    const out: [number, number][][] = []; let cur: [number, number][] = []
    days.forEach((day, i) => {
      const c = state.checkins[day], v = c && d.get(c)
      if (v === undefined) { if (cur.length) out.push(cur); cur = [] } else cur.push([x(i), y(v)])
    })
    if (cur.length) out.push(cur)
    return out
  }
  const smooth = (p: [number, number][]) => p.map((pt, i) => {
    if (!i) return `M${pt[0]},${pt[1]}`
    const p0 = p[i - 2] ?? p[i - 1]!, p1 = p[i - 1]!, p2 = pt, p3 = p[i + 1] ?? pt
    return `C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`
  }).join(' ')
  const events = [
    ...state.timeline.filter(e => marks.includes(e.kind)).map(e => ({ d: eventDate(e.start), label: e.title })),
    ...(marks.includes('appt') ? state.appointments.filter(a => !a.cancelled).map(a => ({ d: new Date(a.when), label: [a.provider, a.title].filter(Boolean).join(' · ') })) : []),
  ].flatMap(e => e.d && !isNaN(+e.d) && idx.has(toISO(e.d)) ? [{ i: idx.get(toISO(e.d))!, label: e.label }] : [])
  const step = Math.max(1, Math.ceil(days.length / 14))
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="in-chart" role="img" aria-label="Chart of your check-ins over time">
      <defs>{dims.map(d => <linearGradient key={d.key} id={`g-${d.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={d.color} stopOpacity=".22" /><stop offset="1" stopColor={d.color} stopOpacity="0" /></linearGradient>)}</defs>
      {[1, 2, 3, 4, 5].map(v => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#f0f0f2" /><text x={4} y={y(v) + 3} fontSize="9" fill="#545a69">{v}</text></g>)}
      {events.map((e, k) => <g key={k}>
        <line x1={x(e.i)} x2={x(e.i)} y1={T - 6} y2={H - B} stroke="#8a8d98" strokeDasharray="3 3" />
        <text x={x(e.i)} y={T - 10} fontSize="9" textAnchor="middle" fill="#00081f">{e.label.length > 22 ? e.label.slice(0, 21) + '…' : e.label}</text>
      </g>)}
      {dims.map((d, n) => runs(d).map((p, k) => <g key={d.key + k}>
        {n === 0 && p.length > 1 && <path d={`${smooth(p)} L${p[p.length - 1]![0]},${H - B} L${p[0]![0]},${H - B} Z`} fill={`url(#g-${d.key})`} />}
        <path d={smooth(p)} fill="none" stroke={d.color} strokeWidth="2" />
        {p.map((pt, j) => <circle key={j} cx={pt[0]} cy={pt[1]} r="2.6" fill={d.color} />)}
      </g>))}
      {days.map((d, i) => i % step === 0 && <text key={d} x={x(i)} y={H - 10} fontSize="8.5" textAnchor="middle" fill="#545a69">{fromISO(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</text>)}
    </svg>
  )
}

function Linked({ links, name }: { links: { f: number; o: number; r: number; n: number }[]; name: string }) {
  const W = 470, rowF = 40, top = 20
  const fy = (i: number) => top + i * rowF + 15
  const oy = (i: number) => top + 15 + i * ((factors.length - 1) * rowF) / (outcomes.length - 1)
  return (
    <div className="in-linked">
      <div>
        <svg viewBox={`0 0 ${W} ${top * 2 + factors.length * rowF}`} className="in-sankey">
          {links.map((l, k) => {
            const x1 = 140, x2 = 330, y1 = fy(l.f), y2 = oy(l.o)
            return <path key={k} d={`M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`} fill="none"
              stroke={l.r > 0 ? '#6b9888' : '#f0dcae'} strokeWidth={2 + Math.abs(l.r) * 8} strokeLinecap="round" opacity=".9" />
          })}
          {factors.map((f, i) => <g key={f.label}><rect x="1" y={fy(i) - 13} width="139" height="26" rx="13" fill="#fff" stroke="#e6e6e9" /><text x="70" y={fy(i) + 4} fontSize="11" textAnchor="middle" fill="#00081f">{f.label}</text></g>)}
          {outcomes.map((o, i) => <g key={o.label}><rect x="330" y={oy(i) - 13} width="139" height="26" rx="13" fill="#d5e3dd" /><text x="400" y={oy(i) + 4} fontSize="11" textAnchor="middle" fill="#00081f">{o.label}</text></g>)}
        </svg>
        <div className="between tiny" style={{ fontWeight: 500 }}><span>Things in {name}’s day on the left, how {name} feels on the right. Thicker line = stronger link.</span><span>1 is lowest, 5 is highest.</span></div>
      </div>
      <div className="in-influence">
        <div className="tiny muted" style={{ letterSpacing: '.04em' }}>BIGGEST INFLUENCE OF EACH</div>
        {factors.map((f, i) => {
          const best = links.filter(l => l.f === i).sort((a, b) => Math.abs(b.r) - Math.abs(a.r))[0]
          return (
            <div key={f.label} className="between">
              <span>{f.label}</span>
              {best ? <i className={best.r > 0 ? 'good' : 'low'}>{best.r > 0 ? '↑' : '↓'} {outcomes[best.o]!.label}</i> : <em>no clear effect</em>}
            </div>
          )
        })}
        <p className="tiny muted">Green = helps · Gold = weighs down. These are links, not proof of cause.</p>
      </div>
    </div>
  )
}
