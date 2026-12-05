import { SevaBubble } from './components/SevaBubble'
import { Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import { AppLayout } from './components/Layout'
import { CarePartnerSoon, CreateAccount, ForgotPassword, Login, NewPassword, Signup, Verify } from './pages/Auth'
import { BasicsStep, CareCircleStep, HealthStep, LifeStep, PlanStep } from './pages/Onboarding'
import Home from './pages/Home'
import CheckIn from './pages/CheckIn'
import { Goals, Journal } from './pages/MySpace'
import Insights from './pages/Insights'
import { Profile, Resources, Settings, Timeline } from './pages/More'
import Share from './pages/Share'
import Community from './pages/Community'
import Care from './pages/Care'
import { Seva } from './pages/Seva'
import { useStore } from './store'

function RequireAuth({ children }: { children: ReactNode }) {
  const { state } = useStore()
  if (!state.account) return <Navigate to="/signup" replace />
  if (!state.onboarded) return <Navigate to="/create-account" replace />
  return <>{children}</>
}

export default function App() {
  const { state } = useStore()
  return (
    <>
    <SevaBubble />
    <Routes>
      <Route path="/" element={<Navigate to={state.onboarded && state.signedIn ? '/app' : '/signup'} replace />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/verify" element={<Verify />} />
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-code" element={<Verify mode="reset" />} />
      <Route path="/new-password" element={<NewPassword />} />
      <Route path="/create-account" element={<CreateAccount />} />
      <Route path="/care-partner" element={<CarePartnerSoon />} />
      <Route path="/onboarding/plan" element={<PlanStep />} />
      <Route path="/onboarding/basics" element={<BasicsStep />} />
      <Route path="/onboarding/care-circle" element={<CareCircleStep />} />
      <Route path="/onboarding/life" element={<LifeStep />} />
      <Route path="/onboarding/health" element={<HealthStep />} />
      <Route path="/app" element={<RequireAuth><AppLayout /></RequireAuth>}>
        <Route index element={<Home />} />
        <Route path="seva" element={<Seva />} />
        <Route path="check-in" element={<CheckIn />} />
        <Route path="care" element={<Care />} />
        <Route path="timeline" element={<Timeline />} />
        <Route path="insights" element={<Insights />} />
        <Route path="profile" element={<Profile />} />
        <Route path="goals" element={<Goals />} />
        <Route path="journal" element={<Journal />} />
        <Route path="share" element={<Share />} />
        <Route path="community" element={<Community />} />
        <Route path="resources" element={<Resources />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  )
}
