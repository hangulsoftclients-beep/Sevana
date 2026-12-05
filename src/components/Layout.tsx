import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useEffect, useState, type ReactNode } from 'react'
import {
  House, MessageCircleHeart, ClipboardList, Cross, Clock, ChartColumn, User, Target,
  NotebookPen, Share2, Users, Globe, Settings, Lock, LogOut, Search, Bell,
} from 'lucide-react'
import logo from '../assets/illustrations/logo.png'
import { isUnlocked, initials, useStore } from '../store'
import { supabase } from '../lib/auth'
import { lastSyncError, onSyncStatus, type SyncStatus } from '../lib/sync'

type Item = { to: string; label: string; icon: ReactNode; feature?: string }
const groups: { title?: string; items: Item[] }[] = [
  { items: [
    { to: '/app', label: 'Home', icon: <House size={16} /> },
    { to: '/app/seva', label: 'Talk with Seva', icon: <MessageCircleHeart size={16} /> },
  ] },
  { title: 'My story', items: [
    { to: '/app/check-in', label: 'Daily Check-in', icon: <ClipboardList size={16} /> },
    { to: '/app/care', label: 'Care', icon: <Cross size={16} /> },
    { to: '/app/timeline', label: 'Timeline', icon: <Clock size={16} /> },
    { to: '/app/insights', label: 'Insights', icon: <ChartColumn size={16} />, feature: 'insights' },
    { to: '/app/profile', label: 'Profile', icon: <User size={16} /> },
  ] },
  { title: 'My space', items: [
    { to: '/app/goals', label: 'Goals', icon: <Target size={16} />, feature: 'goals' },
    { to: '/app/journal', label: 'Journal', icon: <NotebookPen size={16} />, feature: 'journal' },
  ] },
  { title: 'Connect', items: [
    { to: '/app/share', label: 'Share', icon: <Share2 size={16} />, feature: 'share' },
    { to: '/app/community', label: 'Community', icon: <Users size={16} />, feature: 'community' },
  ] },
  { title: 'More', items: [
    { to: '/app/resources', label: 'Resources', icon: <Globe size={16} />, feature: 'resources' },
    { to: '/app/settings', label: 'Setting', icon: <Settings size={16} /> },
  ] },
]

export function Sidebar() {
  const { state, update } = useStore()
  const nav = useNavigate()
  const name = state.account?.name || 'Alex Williams'
  return (
    <aside className="sidebar">
      <div className="brand"><img src={logo} alt="Sevana" height={30} /></div>
      <nav>
        {groups.map((g, i) => (
          <div key={i} className="stack" style={{ gap: 2 }}>
            {g.title && <div className="nav-group">{g.title}</div>}
            {g.items.map(it => (
              <NavLink key={it.to} to={it.to} end={it.to === '/app'} className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}>
                {it.icon}<span>{it.label}</span>
                {it.feature && !isUnlocked(state.plan, it.feature) && <Lock size={14} className="lock" />}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="user-card">
        <div className="avatar" />
        <div className="grow">
          <div className="small" style={{ fontWeight: 500 }}>{name}</div>
          <div className="tiny muted">Survivor</div>
        </div>
        <button className="icon-btn" title="Log out" style={{ color: 'var(--danger)' }}
          onClick={() => { void supabase?.auth.signOut(); update(s => ({ ...s, signedIn: false })); nav('/login') }}>
          <LogOut size={16} />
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
    <header className="page-head">
      <div>
        <h1 style={big ? { fontSize: 20 } : undefined}>{title}</h1>
        {sub && <p style={big ? { fontSize: 12 } : undefined}>{sub}</p>}
      </div>
      {right ?? (big && (
        <div className="row">
          <button className="icon-btn"><Search size={16} /></button>
          <button className="icon-btn"><Bell size={16} /><span className="dot" /></button>
          <div className="avatar-ring">{initials(state.account?.name || 'Alex John')}</div>
        </div>
      ))}
    </header>
  )
}
