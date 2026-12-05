import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Clock, Heart, Search, Send, ShieldCheck, User, Waypoints } from 'lucide-react'
import communityArt from '../assets/illustrations/community.png'
import { PageHead } from '../components/Layout'
import { Seg, Upgrade } from '../components/ui'
import { isUnlocked, useStore, type Community as C, type PeerState } from '../store'

/* Community: Figma 788:10727 (locked), 788:14311 (guidelines), 803:17436 (criteria),
   2876:52962 (connections), 803:19832 (sent), 803:20298 (received), 2904:54357 (connected). */

const criteria = [
  ['age', 'Age Range', 'Connect with people in a similar age group.'],
  ['location', 'Location', 'Connect with people in your area.'],
  ['experience', 'Shared Experiences', 'Find others who can relate to what you’ve experienced.'],
  ['health', 'Health Journey', 'Connect to navigating similar health or recovery journeys.'],
  ['medication', 'Medication Experience', 'Find people taking similar medications.'],
] as const
const label: Record<string, string> = { age: 'Age range', location: 'Location', experience: 'Shared experiences', health: 'Health journey', medication: 'Medication' }

/** Sample people to match with, until matching runs on the server. */
const people = [
  { id: 'p1', name: 'Anonymous', tags: ['health', 'medication', 'experience'], intro: 'Hello, I was diagnosed last year. Would love to talk.' },
  { id: 'p2', name: 'Anonymous', tags: ['health', 'age'], intro: 'Hi, still finding my routine after a hard year. Happy to share what helped.' },
  { id: 'p3', name: 'Anonymous', tags: ['medication', 'location'], intro: 'Hello, I just started a new medicine and would like to hear from others.' },
  { id: 'p4', name: 'Anonymous', tags: ['experience', 'health', 'medication'], intro: 'Hi, sleep has been my biggest challenge. Would love to compare notes.' },
  { id: 'p5', name: 'Anonymous', tags: ['medication'], intro: 'Hello, my doctor changed my dose recently. Would love to talk.' },
]
type Person = typeof people[number]
const match = (p: Person, mine: string[]) => mine.length ? Math.round(100 * p.tags.filter(t => mine.includes(t)).length / Math.min(mine.length, p.tags.length) / 10) * 10 : 0
const shared = (p: Person, mine: string[]) => p.tags.filter(t => mine.includes(t))
const now = () => new Date().toISOString()
const when = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' })

export default function Community() {
  const { state, update } = useStore()
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState(false)
  const c = state.community
  const set = (fn: (c: C) => C) => update(s => ({ ...s, community: fn(s.community) }))
  const setPeer = (id: string, p: PeerState | null) => set(c => { const peers = { ...c.peers }; if (p) peers[id] = p; else delete peers[id]; return { ...c, peers } })
  const sub = 'Connect privately with others who may understand what you’re going through.'
  if (!isUnlocked(state.plan, 'community')) return <><PageHead title="Connect with others" sub={sub} /><Upgrade art={communityArt} feature="Community" /></>
  if (!c.agreed) return <><PageHead title="Connect with others" sub={sub} /><Guidelines onAgree={() => set(c => ({ ...c, agreed: true }))} /></>
  if (!c.criteria.length || editing) return <><PageHead title="Connect with others" sub={sub} /><Criteria c={c} onSave={(criteria, note) => {
    set(c => {
      const peers = { ...c.peers }
      // One person reaches out first, so “Received” is not empty on day one.
      if (!Object.keys(peers).length) peers.p5 = { status: 'received', fromThem: true, intro: people[4]!.intro, at: now() }
      return { ...c, criteria, note, peers }
    }); setEditing(false)
  }} /></>

  const tab = (params.get('tab') ?? 'connections') as 'connections' | 'sent' | 'received' | 'connected'
  const st = (id: string) => c.peers[id]
  const mine = c.criteria
  return (
    <>
      <PageHead title="Connect with others" sub={sub} right={<button className="btn btn-primary btn-sm" onClick={() => setEditing(true)}>Refresh connections criteria</button>} />
      <Seg value={tab} onChange={t => setParams(t === 'connections' ? {} : { tab: t }, { replace: true })}
        options={[{ value: 'connections', label: 'Connections' }, { value: 'sent', label: 'Sent' }, { value: 'received', label: 'Received' }, { value: 'connected', label: 'Connected' }]} />
      {tab === 'connections' && <>
        <div className="card cm-sec">
          <div className="between"><div className="h-md">People you may connect with.</div><button className="btn btn-primary btn-sm" onClick={() => setEditing(true)}>Change preferences</button></div>
          <div className="cm-grid">
            {people.filter(p => !st(p.id) && match(p, mine) > 0).map(p => <Suggest key={p.id} p={p} mine={mine}
              onHello={intro => setPeer(p.id, { status: 'sent', intro, at: now() })} onNo={() => setPeer(p.id, { status: 'notnow', at: now() })} />)}
          </div>
          {!people.some(p => !st(p.id) && match(p, mine) > 0) && <div className="small muted">No new people right now. Try changing your preferences.</div>}
        </div>
        {people.some(p => st(p.id)?.status === 'notnow' && !st(p.id)?.fromThem) && <div className="card cm-sec">
          <div className="h-md">Not for me</div>
          <div className="cm-warn">Warning: Connections will be removed automatically after 7 days.</div>
          <div className="cm-grid">{people.filter(p => st(p.id)?.status === 'notnow' && !st(p.id)?.fromThem).map(p => (
            <div key={p.id} className="cm-card"><Head p={p} mine={mine} /><div className="cm-quote">“{p.intro}”</div>
              <button className="btn btn-primary btn-sm" onClick={() => setPeer(p.id, null)}>Say hello again</button></div>
          ))}</div>
        </div>}
      </>}
      {tab === 'sent' && <div className="card cm-sec">
        <div className="h-md">Requests you’ve sent</div>
        {people.filter(p => st(p.id)?.status === 'sent').map(p => (
          <div key={p.id} className="cm-card"><Head p={p} mine={mine} /><div className="cm-quote">“{st(p.id)!.intro || 'Hello'}”</div>
            <div className="cm-actions"><button className="btn btn-primary btn-sm" disabled>Requested</button><button className="btn btn-outline btn-sm" onClick={() => setPeer(p.id, null)}>Cancel</button></div></div>
        ))}
        {!people.some(p => st(p.id)?.status === 'sent') && <div className="small muted">You haven’t sent any requests yet.</div>}
        <div className="tiny muted center">Connections require mutual consent. The other person will see your anonymous intro before accepting.</div>
      </div>}
      {tab === 'received' && <>
        <div className="card cm-sec">
          <div className="h-md">Waiting for you</div>
          {people.filter(p => st(p.id)?.status === 'received').map(p => (
            <div key={p.id} className="cm-card"><Head p={p} mine={mine} /><div className="cm-quote">“{st(p.id)!.intro}”</div>
              <div className="cm-actions">
                <button className="btn btn-primary btn-sm" onClick={() => setPeer(p.id, { ...st(p.id)!, status: 'connected', messages: [{ from: 'them', text: st(p.id)!.intro ?? 'Hello', at: st(p.id)!.at }] })}>Say hello</button>
                <button className="btn btn-outline btn-sm" onClick={() => setPeer(p.id, { ...st(p.id)!, status: 'notnow' })}>Not needed</button></div></div>
          ))}
          {!people.some(p => st(p.id)?.status === 'received') && <div className="small muted">No one is waiting right now.</div>}
          <div className="tiny muted center">Connections require mutual consent. The other person will see your anonymous intro before accepting.</div>
        </div>
        {people.some(p => st(p.id)?.status === 'notnow' && st(p.id)?.fromThem) && <div className="card cm-sec">
          <div className="h-md">Not for me</div>
          {people.filter(p => st(p.id)?.status === 'notnow' && st(p.id)?.fromThem).map(p => (
            <div key={p.id} className="cm-card"><Head p={p} mine={mine} /><div className="cm-quote">“{st(p.id)!.intro}”</div>
              <button className="btn btn-primary btn-sm" onClick={() => setPeer(p.id, { ...st(p.id)!, status: 'received' })}>Say hello again</button></div>
          ))}
          <div className="tiny muted center">Connections will be removed automatically after 7 days.</div>
        </div>}
      </>}
      {tab === 'connected' && <Connected c={c} mine={mine} setPeer={setPeer} />}
    </>
  )
}

function Head({ p, mine }: { p: Person; mine: string[] }) {
  return <>
    <div className="between"><div className="row" style={{ gap: 10 }}><span className="cm-av">A</span><b className="small">{p.name}</b></div><span className="cm-match">{match(p, mine)}% match</span></div>
    <div className="row" style={{ gap: 6 }}>{shared(p, mine).map(t => <span key={t} className="cm-tag">{label[t]}</span>)}</div>
  </>
}

function Suggest({ p, mine, onHello, onNo }: { p: Person; mine: string[]; onHello: (intro: string) => void; onNo: () => void }) {
  const [intro, setIntro] = useState('')
  return (
    <div className="cm-card">
      <Head p={p} mine={mine} />
      <div className="cm-intro"><textarea maxLength={500} rows={2} placeholder={`e.g., “${p.intro}”`} value={intro} onChange={e => setIntro(e.target.value)} /><span>{intro.length}/500</span></div>
      <div className="cm-actions"><button className="btn btn-primary btn-sm" onClick={() => onHello(intro.trim() || p.intro)}>Say hello</button><button className="btn btn-outline btn-sm" onClick={onNo}>Not now</button></div>
    </div>
  )
}

function Guidelines({ onAgree }: { onAgree: () => void }) {
  const [ok, setOk] = useState(false)
  const cols = [
    [<ShieldCheck size={15} />, 'Privacy and safety', ['Your real name is never shared.', 'Every connection needs both people to agree.', 'You choose which criteria to use for matching.', 'You can end a connection or withdraw at any time.', 'Seva doesn’t read your community messages.', 'You can delete a connection and its messages.'],
      <div className="cm-note">They’ll see only the criteria you choose to share, never your name or exact location.</div>],
    [<Heart size={15} />, 'Community guidelines', ['Be kind. Listen first.', 'Share what has worked for you. Don’t tell others what to take or do.', 'Don’t share names, phone numbers, addresses, or links.', '“Not right now” is a complete answer. Respect it.', 'No harassment, hate, or selling.', 'If someone is in crisis, encourage them to call or text 988.'],
      <p className="small" style={{ margin: 0 }}>Use Report or Block in any conversation. Breaking the guidelines can end access.</p>],
    [<Waypoints size={15} />, 'How matching works', ['You pick what matters: for example age range, region, or shared experiences.', 'We compare only those criteria with other people who choose them.', 'You’re matched with the same role by default, so care partners meet care partners.', 'You see what you have in common, not a score.', 'No one is contacted until you say hello and they accept.', 'You can change your criteria or pause matching anytime.'], null],
  ] as const
  return (
    <div className="card cm-center">
      <div className="center stack" style={{ gap: 6 }}><h2 className="h-lg" style={{ margin: 0 }}>Find people who understand</h2>
        <p className="small" style={{ margin: 0, maxWidth: 480 }}>Connect privately with others who may understand what you’re going through. Go at your own pace.</p></div>
      <div className="cm-rules">{cols.map(([icon, title, items, extra]) => (
        <div key={title} className="cm-rule"><span className="cm-ic">{icon}</span><b>{title}</b><ul>{items.map(i => <li key={i}>{i}</li>)}</ul>{extra}</div>
      ))}</div>
      <label className="row small" style={{ gap: 8, cursor: 'pointer' }}><input type="checkbox" className="cm-check" checked={ok} onChange={e => setOk(e.target.checked)} />I’ve read this and I agree to the community guidelines.</label>
      <button className="btn btn-primary btn-sm" style={{ minWidth: 170 }} disabled={!ok} onClick={onAgree}>Agree &amp; continue</button>
    </div>
  )
}

function Criteria({ c, onSave }: { c: C; onSave: (criteria: string[], note: string) => void }) {
  const [sel, setSel] = useState<string[]>(c.criteria.length ? c.criteria : ['experience', 'health', 'medication'])
  const [note, setNote] = useState(c.note)
  return (
    <div className="card cm-center">
      <img src={communityArt} alt="" width={150} />
      <div className="center stack" style={{ gap: 6 }}><h2 className="h-lg" style={{ margin: 0 }}>Connection Criteria</h2>
        <p className="small" style={{ margin: 0, maxWidth: 470 }}>Choose what matters most to you. We’ll help you connect with people who share similar experiences and understand your journey.</p></div>
      <div className="cm-crit">{criteria.map(([k, t, d]) => {
        const on = sel.includes(k)
        return <label key={k}><input type="checkbox" className="cm-check" checked={on} onChange={() => setSel(on ? sel.filter(x => x !== k) : [...sel, k])} /><span><b>{t}</b><span className="tiny">{d}</span></span></label>
      })}</div>
      <div className="field" style={{ width: '100%' }}><label className="label">Would you like to connect on any thing else?</label>
        <div className="cm-intro"><textarea rows={3} maxLength={300} placeholder="Enter here" value={note} onChange={e => setNote(e.target.value)} /><span>{note.length} / 300</span></div></div>
      <button className="btn btn-primary btn-sm" disabled={!sel.length} onClick={() => onSave(sel, note)}>Save &amp; Find My Community</button>
    </div>
  )
}

function Connected({ c, mine, setPeer }: { c: C; mine: string[]; setPeer: (id: string, p: PeerState | null) => void }) {
  const list = people.filter(p => c.peers[p.id]?.status === 'connected')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(list[0]?.id)
  const [msg, setMsg] = useState('')
  const cur = list.find(p => p.id === open) ?? list[0]
  const ps = cur && c.peers[cur.id]
  const send = () => {
    if (!cur || !ps || !msg.trim()) return
    setPeer(cur.id, { ...ps, messages: [...(ps.messages ?? []), { from: 'me', text: msg.trim(), at: now() }] }); setMsg('')
  }
  const sharesLine = (p: Person) => 'Connected · Shares: ' + shared(p, mine).map(t => label[t]).join(', ')
  return <>
    <div className="cm-warn">Disclaimer: Be kind. Don’t share names, phone numbers, or addresses. This isn’t a place for medical advice.</div>
    {!list.length ? <div className="card small muted">No connections yet. When someone accepts your hello, or you accept theirs, you can talk here.</div> : (
      <div className="cm-chat">
        <div className="card cm-list">
          <div className="cm-search"><Search size={14} /><input placeholder="Search conversations..." value={q} onChange={e => setQ(e.target.value)} /></div>
          {list.filter(p => !q || (c.peers[p.id]?.messages ?? []).some(m => m.text.toLowerCase().includes(q.toLowerCase()))).map(p => {
            const last = c.peers[p.id]?.messages?.slice(-1)[0]
            return <button key={p.id} className={'cm-conv' + (p.id === cur?.id ? ' on' : '')} onClick={() => setOpen(p.id)}>
              <div className="row" style={{ gap: 8 }}><span className="cm-av dark"><User size={13} /></span><div><b>Anonymous</b><div className="tiny muted">{sharesLine(p)}</div></div></div>
              {last && <div className="tiny" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{last.text}</div>}
              {last && <div className="tiny muted row" style={{ gap: 4 }}><Clock size={11} />{when(last.at)}</div>}
            </button>
          })}
        </div>
        {cur && ps && <div className="card cm-thread">
          <div className="between cm-thread-head"><div className="row" style={{ gap: 8 }}><span className="cm-av dark"><User size={13} /></span><div><b>Anonymous</b><div className="tiny muted">{sharesLine(cur)}</div></div></div>
            <button className="btn btn-outline btn-sm" onClick={() => { if (confirm('End this connection? Your messages with them will be deleted.')) setPeer(cur.id, null) }}>End connection</button></div>
          <div className="cm-msgs">{(ps.messages ?? []).map((m, i) => (
            <div key={i} className={'cm-msg ' + m.from}>
              <span className="cm-av dark"><User size={13} /></span>
              <div><b className="small">{m.from === 'me' ? 'You' : 'Anonymous'}</b><div className="cm-bubble">{m.text}</div><div className="tiny muted row" style={{ gap: 4 }}><Clock size={11} />{when(m.at)}</div></div>
            </div>
          ))}</div>
          <div className="cm-crisis">In danger or need help now? Call or text 988 (US), or call 911.</div>
          <div className="row"><input className="input grow" placeholder="Type their message..." value={msg} onChange={e => setMsg(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} />
            <button className="btn btn-primary" style={{ width: 58 }} aria-label="Send" onClick={send}><Send size={15} /></button></div>
        </div>}
      </div>
    )}
  </>
}

