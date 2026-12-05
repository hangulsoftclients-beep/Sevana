import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useState, type ReactNode } from 'react'
import logo from '../assets/illustrations/logo.png'
import { isUnlocked, initials, useStore } from '../store'
import { supabase } from '../lib/auth'
import { lastSyncError, onSyncStatus, type SyncStatus } from '../lib/sync'
import { Icon } from './Icon'
import icHome from '../assets/icons/home.svg'
import icSeva from '../assets/icons/heart-hand.svg'
import icNote from '../assets/icons/note.svg'
import icCare from '../assets/icons/medical-cross.svg'
import icClock from '../assets/icons/clock.svg'
import icChart from '../assets/icons/bar-chart.svg'
import icProfile from '../assets/icons/profile.svg'
import icTarget from '../assets/icons/target.svg'
import icJournal from '../assets/icons/note-2.svg'
import icShare from '../assets/icons/share.svg'
import icPeople from '../assets/icons/people.svg'
import icDocs from '../assets/icons/document-copy.svg'
import icSetting from '../assets/icons/setting.svg'
import icLock from '../assets/icons/lock.svg'
import icLogout from '../assets/icons/logout.svg'
import icSearch from '../assets/icons/search.svg'
import icBell from '../assets/icons/bell.svg'

type Sub = { label: string; tab: string }
type Item = { to: string; label: string; icon: string; feature?: string; subs?: Sub[] }
const groups: { title?: string; items: Item[] }[] = [
  { items: [
    { to: '/app', label: 'Home', icon: icHome },
    { to: '/app/seva', label: 'Talk with Seva', icon: icSeva },
  ] },
  { title: 'My story', items: [
    { to: '/app/check-in', label: 'Daily Check-in', icon: icNote, subs: [{ label: 'Structured', tab: 'structured' }, { label: 'Quick notes', tab: 'quick' }] },
    { to: '/app/care', label: 'Care', icon: icCare, subs: [{ label: 'Doctor', tab: 'team' }, { label: 'Appointment', tab: 'appointments' }, { label: 'Medicine', tab: 'medicine' }] },
    { to: '/app/timeline', label: 'Timeline', icon: icClock, subs: [{ label: 'All', tab: 'all' }, { label: 'Life chapter', tab: 'life' }, { label: 'Health', tab: 'health' }] },
    { to: '/app/insights', label: 'Insights', icon: icChart, feature: 'insights' },
    { to: '/app/profile', label: 'Profile', icon: icProfile, subs: [{ label: 'Basic', tab: 'basics' }, { label: 'Care Circle', tab: 'circle' }, { label: 'Life journey', tab: 'life' }, { label: 'Health Timeline', tab: 'health' }] },
  ] },
  { title: 'My space', items: [
    { to: '/app/goals', label: 'Goals', icon: icTarget, feature: 'goals' },
    { to: '/app/journal', label: 'Journal', icon: icJournal, feature: 'journal' },
  ] },
  { title: 'Connect', items: [
    { to: '/app/share', label: 'Share', icon: icShare, feature: 'share' },
    { to: '/app/community', label: 'Community', icon: icPeople, feature: 'community' },
  ] },
  { title: 'More', items: [
    { to: '/app/resources', label: 'Resources', icon: icDocs, feature: 'resources' },
    { to: '/app/settings', label: 'Setting', icon: icSetting },
  ] },
]

export function Sidebar() {
  const { state, update } = useStore()
  const nav = useNavigate()
  const { pathname, search } = useLocation()
  const tab = new URLSearchParams(search).get('tab')
  const name = state.account?.name || 'Alex Williams'
  return (
    <aside className="sidebar">
      <div className="brand"><img src={logo} alt="Sevana" height={29} /></div>
      <nav>
        {groups.map((g, i) => (
          <div key={i} className="stack">
            {g.title && <div className="nav-group">{g.title}</div>}
            {g.items.map(it => {
              const here = it.to === '/app' ? pathname === '/app' : pathname.startsWith(it.to)
              return (
                <div key={it.to} className="stack">
                  <NavLink to={it.to} end={it.to === '/app'} className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}>
                    <Icon src={it.icon} size={16} /><span>{it.label}</span>
                    {it.feature && !isUnlocked(state.plan, it.feature) && <Icon src={icLock} size={16} className="lock" />}
                  </NavLink>
                  {here && it.subs && (
                    <div className="nav-subs">
                      {it.subs.map(sb => (
                        <Link key={sb.tab} to={`${it.to}?tab=${sb.tab}`}
                          className={'nav-sub' + ((tab ?? it.subs![0].tab) === sb.tab ? ' on' : '')}>{sb.label}</Link>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </nav>
      <div className="user-card">
        <div className="avatar" />
        <div className="grow stack" style={{ gap: 2 }}>
          <div className="user-name">{name}</div>
          <div className="user-role">Survivor</div>
        </div>
        <button className="icon-btn logout" title="Log out"
          onClick={() => { void supabase?.auth.signOut(); update(s => ({ ...s, signedIn: false })); nav('/login') }}>
          <img src={icLogout} alt="" width={20} height={20} />
        </button>
      </div>
    </aside>
  )
}

function SyncNotice() {
  const [status, setStatus] = useState<SyncStatus>('idle')
  useEffect(() => onSyncStatus(setStatus), [])
  if (status !== 'error') return null
  return (
    <div className="sync-notice" role="status">
      Couldn’t save to the cloud. Your changes are kept on this device and will retry automatically.
      {lastSyncError && <div style={{ marginTop: 4, fontSize: 11, opacity: .8, wordBreak: 'break-word' }}>Reason: {lastSyncError}</div>}
    </div>
  )
}

export function AppLayout() {
  return (
    <div className="shell">
      <Sidebar />
      <main className="main"><Outlet /></main>
      <SyncNotice />
    </div>
  )
}

export function PageHead({ title, sub, right, big }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; big?: boolean }) {
  const { state } = useStore()
  return (
    <header className={'page-head' + (big ? ' big' : '')}>
      <div className="stack" style={{ gap: 6 }}>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {right ?? (big && (
        <div className="row" style={{ gap: 8 }}>
          <button className="icon-btn" aria-label="Search"><img src={icSearch} alt="" width={16} height={16} /></button>
          <button className="icon-btn" aria-label="Notifications"><img src={icBell} alt="" width={18} height={18} /><span className="dot" /></button>
          <div className="avatar-ring">{initials(state.account?.name || 'Alex John')}</div>
        </div>
      ))}
    </header>
  )
}
