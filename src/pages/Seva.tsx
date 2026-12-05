import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import sevaFlower from '../assets/illustrations/seva-flower.png'
import sevaMark from '../assets/illustrations/seva-mark.png'
import icAttach from '../assets/icons/attach-circle.svg'
import icMic from '../assets/icons/microphone.svg'
import icSend from '../assets/icons/send.svg'
import { PageHead } from '../components/Layout'
import { useToast } from '../components/ui'
import { chatList, useSeva } from '../lib/useSeva'
import { initials, useStore } from '../store'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** 12-Dec-2026, as in the Figma "Recent Chats" list. */
export const chatDate = (iso: string) => {
  const d = iso ? new Date(iso) : new Date()
  return `${String(d.getDate()).padStart(2, '0')}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`
}
const clock = (iso?: string) => (iso ? new Date(iso) : new Date()).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

/** Seva's round avatar: the Sevana mark in sage on light sage. */
export function SevaAvatar({ size = 30 }: { size?: number }) {
  return (
    <span className="seva-avatar" style={{ width: size, height: size }}>
      <span style={{ WebkitMaskImage: `url("${sevaMark}")`, maskImage: `url("${sevaMark}")` }} />
    </span>
  )
}

type SpeechRec = { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; start: () => void; stop: () => void }

/* ---------- Talk with Seva (Figma: Seva 578:6046) ---------- */
export function Seva() {
  const { state } = useStore()
  const [params] = useSearchParams()
  const { messages, chatId, send, busy, partial, newChat, openChat } = useSeva('/app/seva')
  const [msg, setMsg] = useState('')
  const [listening, setListening] = useState<SpeechRec | null>(null)
  const end = useRef<HTMLDivElement>(null)
  const toast = useToast()
  const chats = chatList(state.sevaChat)
  const me = initials(state.account?.name || 'You')

  useEffect(() => { if (params.get('prompt') === 'week' && messages.length === 0) void send('Can we reflect on my week?') // eslint-disable-line
  }, [])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [messages.length, busy, partial])

  const submit = () => { const t = msg; setMsg(''); void send(t) }
  const dictate = () => {
    if (listening) { listening.stop(); return }
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec }
    const Rec = w.SpeechRecognition ?? w.webkitSpeechRecognition
    if (!Rec) { toast.show('Voice typing is not supported in this browser'); return }
    const r = new Rec()
    r.lang = navigator.language || 'en-US'; r.interimResults = false
    r.onresult = e => setMsg(m => (m ? m + ' ' : '') + e.results[0][0].transcript)
    r.onend = () => setListening(null)
    r.start(); setListening(r)
  }

  return (
    <>
      <PageHead title="Ask Seva" sub="A supportive space to ask questions, reflect on your experiences, and find helpful guidance." />
      <div className="seva-disclaimer">Disclaimer : Seva is an AI guide, not a clinician. It can make mistakes and doesn't give medical advice.</div>
      <div className="seva-page">
        <section className="seva-chats">
          <div className="seva-chats-title">Recent Chats</div>
          <div className="seva-chats-list">
            {chats.length === 0 && <div className="seva-chat on"><span>Seva chat</span><span className="d">{chatDate('')}</span></div>}
            {chats.map(c => (
              <button key={c.id} className={'seva-chat' + (c.id === chatId ? ' on' : '')} onClick={() => openChat(c.id)}>
                <span>Seva chat</span><span className="d">{chatDate(c.last)}</span>
              </button>
            ))}
          </div>
          <button className="seva-new" onClick={newChat}>New chat</button>
        </section>

        <section className="seva-main">
          <div className="seva-thread">
            {messages.length === 0 && !busy ? (
              <div className="stack" style={{ alignItems: 'center', margin: 'auto', gap: 12 }}>
                <img src={sevaFlower} alt="" width={150} />
                <div className="h-sm" style={{ fontWeight: 500 }}>How Seva helps</div>
                <div className="card-muted stack tiny muted" style={{ width: '100%', maxWidth: 400, alignItems: 'center', gap: 8, padding: 24 }}>
                  <span>Asks open questions about your experience.</span><span>Reflects back what you say.</span><span>Offers one small next step, a choice and not a demand.</span>
                </div>
              </div>
            ) : messages.map((m, i) => m.from === 'seva' ? (
              <div key={i} className="seva-row in">
                <SevaAvatar />
                <div className="seva-col">
                  <div className="seva-meta"><b>Seva AI</b><span>{clock(m.at)}</span></div>
                  <div className="seva-bubble in">{m.text}</div>
                </div>
              </div>
            ) : (
              <div key={i} className="seva-row out">
                <div className="seva-col">
                  <div className="seva-meta"><span>{clock(m.at)}</span><b>You</b></div>
                  <div className="seva-bubble out">{m.text}</div>
                </div>
                <span className="seva-me">{me}</span>
              </div>
            ))}
            {busy && (
              <div className="seva-row in">
                <SevaAvatar />
                <div className="seva-col">
                  <div className="seva-meta"><b>Seva AI</b><span>{clock()}</span></div>
                  {partial ? <div className="seva-bubble in">{partial}</div> : <div className="seva-bubble in typing"><span /><span /><span /></div>}
                </div>
              </div>
            )}
            <div ref={end} />
          </div>
          <form className="seva-input" onSubmit={e => { e.preventDefault(); submit() }}>
            <input placeholder="Type your message ..." value={msg} onChange={e => setMsg(e.target.value)} />
            <div className="row" style={{ gap: 4 }}>
              <button type="button" className="seva-tool" title="Attach" onClick={() => toast.show('Attachments are coming soon')}><img src={icAttach} alt="" width={20} height={20} /></button>
              <button type="button" className={'seva-tool' + (listening ? ' on' : '')} title={listening ? 'Stop voice typing' : 'Voice typing'} onClick={dictate}><img src={icMic} alt="" width={20} height={20} /></button>
            </div>
            <button type="submit" className="seva-send" disabled={busy} aria-label="Send"><img src={icSend} alt="" width={20} height={20} /></button>
          </form>
        </section>
      </div>
      {toast.node}
    </>
  )
}
