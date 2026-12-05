import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, X } from 'lucide-react'

export function Seg<T extends string>({ value, options, onChange, style }: {
  value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; style?: React.CSSProperties
}) {
  return (
    <div className="seg" style={style}>
      {options.map(o => (
        <button key={o.value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

export function PasswordInput({ placeholder, value, onChange }: { placeholder: string; value: string; onChange: (v: string) => void }) {
  const [show, setShow] = useState(false)
  return (
    <div className="input-wrap">
      <input className="input" type={show ? 'text' : 'password'} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} />
      <button type="button" className="eye" onClick={() => setShow(!show)} aria-label="Show password">
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  )
}

export function Modal({ title, sub, onClose, children, width = 480 }: { title: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode; width?: number }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="modal" style={{ maxWidth: width }} onMouseDown={e => e.stopPropagation()}>
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <div>
            <div className="h-md">{title}</div>
            {sub && <div className="small muted">{sub}</div>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 2200)
    return () => clearTimeout(t)
  }, [msg])
  return { show: setMsg, node: msg ? <div className="toast">{msg}</div> : null }
}

/** The "Upgrade your plan to unlock X" state used by Share and Community. */
export function Upgrade({ art, feature }: { art: string; feature: string }) {
  const nav = useNavigate()
  return (
    <div className="card grow" style={{ display: 'grid', placeItems: 'center', minHeight: 520 }}>
      <div className="stack" style={{ alignItems: 'center', gap: 14, textAlign: 'center' }}>
        <img src={art} alt="" width={160} className="blend" />
        <div style={{ fontSize: 20, fontWeight: 600 }}>Upgrade your plan to unlock {feature}.</div>
        <button className="btn btn-primary btn-sm" onClick={() => nav('/app/settings?tab=plans')}>Upgrade plan</button>
      </div>
    </div>
  )
}

export function LockBtn({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return <button className="btn btn-primary btn-sm" onClick={onClick}><Lock size={13} />{children}</button>
}

export function CharArea({ value, onChange, placeholder, max = 500, rows = 4 }: { value: string; onChange: (v: string) => void; placeholder: string; max?: number; rows?: number }) {
  return (
    <div className="stack" style={{ border: '1px solid var(--line)', borderRadius: 12, background: '#fff', padding: '10px 14px 8px' }}>
      <textarea value={value} maxLength={max} rows={rows} placeholder={placeholder} onChange={e => onChange(e.target.value)}
        style={{ border: 0, outline: 'none', resize: 'vertical', fontSize: 12, background: 'transparent' }} />
      <div className="char-count">{value.length}/{max} Char</div>
    </div>
  )
}
