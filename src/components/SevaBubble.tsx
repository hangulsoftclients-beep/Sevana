import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Send, X, Maximize2, ArrowRight } from 'lucide-react'
import seva from '../assets/illustrations/seva.png'
import { useStore } from '../store'
import { askSeva, pageTips } from '../lib/seva'

const HIDDEN = ['/signup', '/verify', '/login', '/forgot-password', '/reset-code', '/new-password', '/create-account', '/care-partner', '/app/seva']

export function SevaBubble() {
  const { state, update } = useStore()
  const { pathname } = useLocation()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [teaser, setTeaser] = useState(false)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [partial, setPartial] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const { title, tips } = pageTips(pathname, state)

  // Show a short hint when the page changes or your data gives Seva something new to say.
  const lead = tips[0]?.text ?? ''
  useEffect(() => { setOpen(false) }, [pathname])
  useEffect(() => {
    if (!lead) return
    const key = 'sevana.tip.' + pathname + '|' + lead
    if (sessionStorage.getItem(key)) { setTeaser(false); return }
    const show = setTimeout(() => { setTeaser(true); sessionStorage.setItem(key, '1') }, 1200)
    const hide = setTimeout(() => setTeaser(false), 9000)
    return () => { clearTimeout(show); clearTimeout(hide) }
  }, [pathname, lead])

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [state.sevaChat.length, open, busy, partial])

  if (!state.signedIn || HIDDEN.some(h => pathname === h || pathname.startsWith(h + '/'))) return null

  const send = async (text: string) => {
    if (!text.trim() || busy) return
    const history = [...state.sevaChat, { from: 'me' as const, text }]
    update(s => ({ ...s, sevaChat: [...s.sevaChat, { from: 'me', text }] }))
    setMsg(''); setBusy(true)
    const reply = await askSeva(history, pathname, state, setPartial)
    update(s => ({ ...s, sevaChat: [...s.sevaChat, { from: 'seva', text: reply }] }))
    setBusy(false); setPartial('')
  }
  const recent = state.sevaChat.slice(-12)

  return (
    <div className="seva-fab">
      {open && (
        <div className="seva-panel" role="dialog" aria-label="Seva">
          <div className="seva-panel-head">
            <img src={seva} alt="" width={36} height={36} />
            <div className="grow">
              <div style={{ fontWeight: 600, fontSize: 14 }}>Seva</div>
              <div className="tiny muted">{title}</div>
            </div>
            <button className="icon-btn" title="Open full chat" onClick={() => nav('/app/seva')}><Maximize2 size={15} /></button>
            <button className="icon-btn" title="Close" onClick={() => setOpen(false)}><X size={16} /></button>
          </div>
          <div className="seva-panel-body">
            <div className="stack" style={{ gap: 8 }}>
              {tips.map((t, i) => (
                <button key={i} className="seva-tip" onClick={() => { if (t.to) nav(t.to); else if (t.ask) send(t.ask) }} disabled={!t.to && !t.ask}>
                  <span>{t.text}</span>{(t.to || t.ask) && <ArrowRight size={14} />}
                </button>
              ))}
            </div>
            {recent.map((m, i) => <div key={i} className={'seva-msg ' + m.from}>{m.text}</div>)}
            {busy && (partial ? <div className="seva-msg seva">{partial}</div> : <div className="seva-msg seva typing"><span /><span /><span /></div>)}
            <div ref={end} />
          </div>
          <form className="seva-panel-foot" onSubmit={e => { e.preventDefault(); send(msg) }}>
            <input className="input" placeholder="Ask Seva anything…" value={msg} onChange={e => setMsg(e.target.value)} />
            <button type="submit" className="icon-btn" disabled={busy} style={{ background: 'var(--sage)', color: '#fff', width: 40, height: 40, flex: 'none' }}><Send size={16} /></button>
          </form>
          <div className="tiny muted" style={{ textAlign: 'center', padding: '0 12px 10px', fontSize: 10 }}>Seva is an AI guide, not a clinician.</div>
        </div>
      )}
      {!open && teaser && tips[0] && (
        <button className="seva-teaser" onClick={() => { setTeaser(false); setOpen(true) }}>
          {tips[0].text}
          <span className="seva-teaser-x" onClick={e => { e.stopPropagation(); setTeaser(false) }}><X size={12} /></span>
        </button>
      )}
      <button className="seva-btn" aria-label={open ? 'Close Seva' : 'Open Seva'} onClick={() => { setOpen(o => !o); setTeaser(false) }}>
        <img src={seva} alt="" />
      </button>
    </div>
  )
}
