import { useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, CircleCheck } from 'lucide-react'
import { pull } from '../lib/sync'
import { emailEnabled, resendSignupCode, sendResetCode, signIn, signUp, updatePassword, verifyResetCode, verifySignupCode } from '../lib/auth'
import logo from '../assets/illustrations/logo.png'
import logoMark from '../assets/illustrations/logo-mark.png'
import signupArt from '../assets/illustrations/signup.png'
import verifyArt from '../assets/illustrations/verify.png'
import passwordArt from '../assets/illustrations/new-password.png'
import loginArt from '../assets/illustrations/login.png'
import roleSelf from '../assets/illustrations/role-self.png'
import rolePartner from '../assets/illustrations/role-partner.png'
import { PasswordInput, Modal } from '../components/ui'
import { useStore } from '../store'

function AuthFrame({ art, heading, caption, children, back }: { art: string; heading?: ReactNode; caption?: ReactNode; children: ReactNode; back?: string }) {
  const nav = useNavigate()
  return (
    <div className="auth" style={{ position: 'relative' }}>
      {back && <button className="btn btn-outline btn-sm" style={{ position: 'absolute', top: 20, left: 20 }} onClick={() => nav(back)}><ArrowLeft size={14} />Back</button>}
      <div className="auth-art">
        {heading && <h2>{heading}</h2>}
        <img src={art} alt="" style={{ width: '100%', maxWidth: 560 }} className="blend" />
        {caption && <p>{caption}</p>}
      </div>
      <div className="auth-form">
        <img src={logo} alt="Sevana" height={38} style={{ margin: '0 auto' }} className="blend" />
        {children}
      </div>
    </div>
  )
}

function Title({ title, sub }: { title: string; sub: string }) {
  return <div className="title"><h1>{title}</h1><p>{sub}</p></div>
}

const emailOk = (e: string) => /\S+@\S+\.\S+/.test(e)

export function Signup() {
  const { update } = useStore()
  const nav = useNavigate()
  const [f, setF] = useState({ name: '', email: '', pw: '', pw2: '', agree: false })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!f.name.trim()) return setErr('Please add your name.')
    if (!emailOk(f.email)) return setErr('Please enter a valid email.')
    if (f.pw.length < 8) return setErr('Use at least 8 characters for your password.')
    if (f.pw !== f.pw2) return setErr("Passwords don't match. Try again")
    if (!f.agree) return setErr('Please agree to the Terms of Service and Privacy Policy.')
    setBusy(true); setErr('')
    const r = await signUp(f.email.trim(), f.pw, f.name.trim())
    setBusy(false)
    if (r.error) return setErr(r.error)
    update(s => ({ ...s, account: { name: f.name.trim(), email: f.email, password: emailEnabled ? '' : f.pw, verified: false } }))
    nav('/verify')
  }
  return (
    <AuthFrame art={signupArt} heading="Your wellness journey starts here"
      caption="Start your wellness journey with a personal space to track your progress, reflect on your experiences, and take control of your well-being.">
      <Title title="Create your account" sub="Takes about a minute. Free to start." />
      <form className="stack" style={{ gap: 12 }} onSubmit={submit}>
        <div className="field"><label className="label">Name</label>
          <input className="input" placeholder="e.g; Neerja" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
        <div className="field"><label className="label">Email</label>
          <input className="input" placeholder="Enter your email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></div>
        <div className="grid-2">
          <div className="field"><label className="label">Password</label>
            <PasswordInput placeholder="Enter your password" value={f.pw} onChange={v => setF({ ...f, pw: v })} /></div>
          <div className="field"><label className="label">Confirm Password</label>
            <PasswordInput placeholder="Re-enter your password" value={f.pw2} onChange={v => setF({ ...f, pw2: v })} /></div>
        </div>
        <label className="check">
          <input type="checkbox" checked={f.agree} onChange={e => setF({ ...f, agree: e.target.checked })} />
          <span>I agree to the <a className="link-u" href="#">Terms of Service</a> and <a className="link-u" href="#">Privacy Policy</a></span>
        </label>
        {err && <div className="small" style={{ color: 'var(--danger)' }}>{err}</div>}
        <button className="btn btn-primary btn-block btn-lg" type="submit" disabled={busy}>{busy ? 'Sending code…' : 'Sign Up'}</button>
        <div className="small muted" style={{ textAlign: 'center', fontWeight: 500 }}>
          Already have an account? <Link className="link" to="/login">Sign In</Link>
        </div>
      </form>
    </AuthFrame>
  )
}

export function Otp({ onDone }: { onDone: (code: string) => void }) {
  const [code, setCode] = useState(['', '', '', '', '', ''])
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const set = (i: number, v: string) => {
    const d = v.replace(/\D/g, '').slice(-1)
    const next = [...code]; next[i] = d; setCode(next)
    if (d && i < 5) refs.current[i + 1]?.focus()
    onDone(next.join(''))
  }
  return (
    <div className="otp">
      {code.map((c, i) => (
        <input key={i} ref={el => { refs.current[i] = el }} value={c} inputMode="numeric" aria-label={`Digit ${i + 1}`}
          onChange={e => set(i, e.target.value)}
          onKeyDown={e => { if (e.key === 'Backspace' && !c && i > 0) refs.current[i - 1]?.focus() }}
          onPaste={e => {
            const p = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6).split('')
            if (p.length) { e.preventDefault(); const n = [...code]; p.forEach((d, j) => { n[j] = d }); setCode(n); onDone(n.join('')) }
          }} />
      ))}
    </div>
  )
}

export function Verify({ mode = 'signup' }: { mode?: 'signup' | 'reset' }) {
  const { state, update } = useStore()
  const nav = useNavigate()
  const email = mode === 'reset' ? sessionStorage.getItem('sevana.resetEmail') ?? '' : state.account?.email ?? ''
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const verify = async () => {
    setBusy(true); setErr('')
    const r = mode === 'reset' ? await verifyResetCode(email, code) : await verifySignupCode(email, code)
    setBusy(false)
    if (r.error) return setErr(r.error.includes('expired') ? 'This code has expired. Tap Resend for a new one.' : 'That code doesn’t match. Check your email and try again.')
    if (mode === 'reset') return nav('/new-password')
    update(s => ({ ...s, account: s.account ? { ...s.account, verified: true } : s.account }))
    nav('/create-account')
  }
  const resend = async () => {
    setErr(''); setNote('')
    const r = mode === 'reset' ? await sendResetCode(email) : await resendSignupCode(email)
    if (r.error) setErr(r.error); else setNote(emailEnabled ? `A new code was sent to ${email}.` : 'Preview mode: no email is sent.')
  }
  return (
    <AuthFrame art={verifyArt} back={mode === 'reset' ? '/forgot-password' : '/signup'}>
      <Title title="Enter verification code" sub={email ? `We’ve sent a verification code to ${email}. Please check your inbox.` : 'We’ve sent a verification code on your email. Please check your inbox.'} />
      <div className="field" style={{ gap: 10 }}>
        <label className="label" style={{ fontSize: 13 }}>Enter your verification code</label>
        <Otp onDone={setCode} />
        {!emailEnabled && <div className="tiny muted">Preview mode: email sending isn’t connected yet, so any 6 digits work.</div>}
        {err && <div className="small" style={{ color: 'var(--danger)' }}>{err}</div>}
        {note && <div className="small" style={{ color: 'var(--sage)' }}>{note}</div>}
      </div>
      <button className="btn btn-primary btn-block btn-lg" disabled={code.length < 6 || busy} onClick={verify}>{busy ? 'Checking…' : 'Verify'} <ArrowRight size={14} /></button>
      <div className="small muted" style={{ textAlign: 'center', fontWeight: 500 }}>
        Didn’t receive a code? <button className="link" onClick={resend}>Resend</button>
      </div>
    </AuthFrame>
  )
}

export function Login() {
  const { state, update } = useStore()
  const nav = useNavigate()
  const [email, setEmail] = useState(state.account?.email ?? '')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!emailOk(email)) return setErr('Please enter a valid email.')
    if (!pw) return setErr('Please enter your password.')
    if (emailEnabled) {
      const r = await signIn(email.trim(), pw)
      if (r.error) return setErr(r.error.includes('not confirmed') ? 'Please verify your email first. Check your inbox for the code.' : r.error)
      const remote = await pull()
      update(s => ({ ...s, ...remote, account: { name: s.account?.name || email.split('@')[0]!, email, password: '', verified: true }, signedIn: true }))
      return nav(remote?.onboarded ? '/app' : '/create-account')
    }
    // Preview: if no account exists yet, create a demo one so the app can be explored.
    if (!emailEnabled && state.account && state.account.email === email && state.account.password !== pw) return setErr('That password doesn’t match.')
    update(s => ({
      ...s,
      account: s.account && s.account.email === email ? s.account : { name: 'Alex Williams', email, password: pw, verified: true },
      signedIn: true,
    }))
    nav(state.onboarded ? '/app' : '/create-account')
  }
  return (
    <AuthFrame art={loginArt} heading="Every journey deserves understanding"
      caption={<>A calmer way to track what you notice<br />understand what’s changing, and feel supported along the way.</>}>
      <Title title="Welcome" sub="Log in to access your account." />
      <form className="stack" style={{ gap: 12 }} onSubmit={submit}>
        <div className="field"><label className="label">Email</label>
          <input className="input" placeholder="Enter your email" value={email} onChange={e => setEmail(e.target.value)} /></div>
        <div className="field"><label className="label">Password</label>
          <PasswordInput placeholder="Enter your password" value={pw} onChange={setPw} /></div>
        <div className="between">
          <label className="check"><input type="checkbox" /> Remember me</label>
          <Link to="/forgot-password" className="small" style={{ color: 'var(--danger)', textDecoration: 'none' }}>Forgot Password?</Link>
        </div>
        {err && <div className="small" style={{ color: 'var(--danger)' }}>{err}</div>}
        <button className="btn btn-primary btn-block btn-lg" type="submit">Log In</button>
        <div className="small muted" style={{ textAlign: 'center', fontWeight: 500, marginTop: 14 }}>
          Don’t have an account? <Link className="link" to="/signup">Sign Up</Link>
        </div>
      </form>
    </AuthFrame>
  )
}

export function ForgotPassword() {
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async () => {
    setBusy(true); setErr('')
    const r = await sendResetCode(email.trim())
    setBusy(false)
    if (r.error) return setErr(r.error)
    sessionStorage.setItem('sevana.resetEmail', email.trim())
    nav('/reset-code')
  }
  return (
    <AuthFrame art={passwordArt} back="/login">
      <Title title="Forgot password?" sub="Enter your email and we’ll send you a link to reset your password." />
      <div className="field"><label className="label">Email</label>
        <input className="input" placeholder="Enter your email" value={email} onChange={e => setEmail(e.target.value)} /></div>
      {err && <div className="small" style={{ color: 'var(--danger)' }}>{err}</div>}
      <button className="btn btn-primary btn-block btn-lg" disabled={!emailOk(email) || busy} onClick={send}>{busy ? 'Sending…' : 'Send code'} <ArrowRight size={14} /></button>
      <div className="small muted" style={{ textAlign: 'center', fontWeight: 500 }}>
        Already have an account? <Link className="link" to="/login">Sign In</Link>
      </div>
    </AuthFrame>
  )
}

export function NewPassword() {
  const { update } = useStore()
  const nav = useNavigate()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [done, setDone] = useState(false)
  const [err, setErr] = useState('')
  const mismatch = pw2.length > 0 && pw !== pw2
  return (
    <AuthFrame art={passwordArt} back="/login">
      <Title title="Create new password?" sub="Enter your new password." />
      <div className="field"><label className="label">New password</label>
        <PasswordInput placeholder="Enter your password" value={pw} onChange={setPw} />
        {pw.length > 0 && pw.length < 8 && <span className="tiny muted">Use min 8 char</span>}</div>
      <div className="field"><label className="label">Confirm new password</label>
        <PasswordInput placeholder="Re-enter your password" value={pw2} onChange={setPw2} />
        {mismatch && <span className="tiny" style={{ color: 'var(--danger)' }}>Passwords don't match. Try again</span>}</div>
      <button className="btn btn-primary btn-block btn-lg" disabled={pw.length < 8 || pw !== pw2}
        onClick={async () => {
          const r = await updatePassword(pw)
          if (r.error) return setErr(r.error)
          if (!emailEnabled) update(s => ({ ...s, account: s.account ? { ...s.account, password: pw } : s.account })); setDone(true)
        }}>
        Update password</button>
      {err && <div className="small" style={{ color: 'var(--danger)' }}>{err}</div>}
      {done && (
        <Modal title="" onClose={() => nav('/login')} width={398}>
          <div className="stack" style={{ alignItems: 'center', gap: 10, textAlign: 'center', paddingBottom: 10 }}>
            <CircleCheck size={56} color="var(--sage)" />
            <div className="h-lg">Password updated</div>
            <div className="small muted">Your password is updated successfully.</div>
            <button className="btn btn-primary" onClick={() => nav('/login')}>Back to log in</button>
          </div>
        </Modal>
      )}
    </AuthFrame>
  )
}

const roles = [
  { id: 'self', title: 'For myself', sub: 'I’m tracking my own wellness journey', art: roleSelf,
    points: ['Own your story, in your own words.', 'Turn what matters into small, doable steps.', 'Show your care team the whole picture.', 'You decide what’s shared, and with whom.'] },
  { id: 'partner', title: 'I’m a care partner', sub: 'I’m supporting a loved one', art: rolePartner,
    points: ['Put it all down, in seconds.', 'Spot patterns while there’s still time to act.', 'Give the doctor months of notes, in minutes.', 'Support for you, too, day or night.'] },
]

export function CreateAccount() {
  const nav = useNavigate()
  const [role, setRole] = useState('self')
  return (
    <div style={{ minHeight: '100vh', background: 'var(--page)', padding: '28px 32px', position: 'relative' }}>
      <img src={logoMark} alt="Sevana" width={52} className="blend" style={{ position: 'absolute', left: 32, top: 28 }} />
      <div style={{ textAlign: 'center', marginBottom: 32 }}>
        <h1 style={{ fontSize: 36, fontWeight: 600 }}>Create account</h1>
        <p className="muted" style={{ fontSize: 15 }}>Create your Sevana account by choosing the role that best describes you.</p>
      </div>
      <div className="rg" style={{ maxWidth: 1200, margin: '0 auto', background: '#eef2f0', borderRadius: 24, padding: 16, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 16 }}>
        {roles.map(r => {
          const on = role === r.id
          return (
            <div key={r.id} onClick={() => setRole(r.id)} className="stack"
              style={{ background: '#fff', borderRadius: 22, padding: 36, cursor: 'pointer', position: 'relative', border: `1px solid ${on ? 'var(--sage)' : 'transparent'}`, boxShadow: on ? '0 4px 14px rgba(0,0,0,.08)' : 'none' }}>
              <span style={{ position: 'absolute', right: 18, top: 18, width: 30, height: 30, borderRadius: 99, border: '1.5px solid ' + (on ? 'var(--sage)' : 'var(--line)'), display: 'grid', placeItems: 'center' }}>
                {on && <span style={{ width: 22, height: 22, borderRadius: 99, background: 'var(--sage)' }} />}
              </span>
              <img src={r.art} alt="" className="blend" style={{ width: '100%', maxWidth: 420, margin: '0 auto 16px' }} />
              <div style={{ fontSize: 22, fontWeight: 600 }}>{r.title}</div>
              <div className="small muted" style={{ fontWeight: 500, marginBottom: 10 }}>{r.sub}</div>
              {r.points.map(p => <div key={p} className="row small" style={{ marginBottom: 8, fontWeight: 500 }}><Check size={13} color="var(--ink-2)" />{p}</div>)}
              <button className="btn btn-primary btn-block" style={{ marginTop: 10 }} disabled={!on}
                onClick={e => { e.stopPropagation(); nav(r.id === 'self' ? '/onboarding/plan' : '/care-partner') }}>Continue</button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function CarePartnerSoon() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--page)' }}>
      <div className="card stack" style={{ alignItems: 'center', gap: 12, padding: 40, textAlign: 'center', maxWidth: 420 }}>
        <img src={rolePartner} alt="" width={240} className="blend" />
        <div className="h-lg">Care partner is coming next</div>
        <p className="small muted">This preview covers the Survivor role. The care partner experience is built in a later step.</p>
        <Link to="/create-account" className="btn btn-primary">Back</Link>
      </div>
    </div>
  )
}
