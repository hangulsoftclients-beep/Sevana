import { CircleCheck } from 'lucide-react'
import type { Plan } from '../store'

export const plans: { id: Plan; name: string; tag: string; price: string; desc: string; heading: string; items: string[] }[] = [
  { id: 'foundation', name: 'Foundation', tag: 'Where you stand.', price: 'Free', desc: 'Start your record and see what’s changing day to day.', heading: 'Included',
    items: ['Your profile', 'Daily Check-ins', 'Timeline, view and edit', 'Medicine', 'Seva usage limit to be set', 'Privacy and safety'] },
  { id: 'pathway', name: 'Pathway', tag: 'Where your going.', price: '$10/month', desc: 'Understand patterns, set goals, and prepare for appointments.', heading: 'Everything in foundation, plus',
    items: ['Goals and journal', 'Custom check-in items', 'Notes and pictures, with AI analysis', 'Differences between views', 'Insights', 'Share summaries with a clinician', 'Resources', '3 life coach group sessions and 3 family support group sessions'] },
  { id: 'bridge', name: 'Bridge', tag: 'who walks with you.', price: '$19/month', desc: 'Bring your people in, with richer notes and 1-1 support.', heading: 'Everything in pathway, plus',
    items: ['Voice notes, with transcript and AI analysis', 'Video, with AI analysis', 'Invite contributors and your circle', 'Community', '1 life coach session, 1-1', '1 family support session, 1-1'] },
]

export function PlanCards({ current, onChoose }: { current: Plan; onChoose: (p: Plan) => void }) {
  return (
    <div className="rg" style={{ background: '#eef2f0', borderRadius: 24, padding: '28px 28px', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 14, alignItems: 'stretch' }}>
      {plans.map(p => {
        const isCurrent = p.id === current
        const recommended = p.id === 'pathway'
        const card = (
          <div className="stack" style={{ background: '#fff', borderRadius: 14, padding: '18px 18px 14px', height: '100%', border: `1px solid ${isCurrent ? 'var(--sage)' : 'var(--line)'}` }}>
            <div className="between" style={{ alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 17, fontWeight: 500 }}>{p.name}</div>
                <div className="small muted">{p.tag}</div>
              </div>
              {isCurrent ? <span className="badge badge-solid">Current plan</span> : recommended && <span className="badge badge-solid">Recommended for you</span>}
            </div>
            <div style={{ fontSize: 22, fontWeight: 500, margin: '8px 0 6px' }}>{p.price}</div>
            <div className="small muted" style={{ paddingBottom: 12, borderBottom: '1px solid var(--line)' }}>{p.desc}</div>
            <div style={{ fontSize: 14, fontWeight: 500, margin: '12px 0 8px' }}>{p.heading}</div>
            <div className="stack" style={{ gap: 9, flex: 1 }}>
              {p.items.map(i => (
                <div key={i} className="row small" style={{ alignItems: 'flex-start' }}>
                  <CircleCheck size={16} fill="var(--sage)" color="#fff" style={{ flexShrink: 0 }} />{i}
                </div>
              ))}
            </div>
            <div style={{ marginTop: 18 }}>
              {isCurrent
                ? <div className="small" style={{ textAlign: 'center', fontWeight: 500, height: 32, lineHeight: '32px' }}>You are here</div>
                : <button className={'btn btn-block ' + (recommended ? 'btn-primary' : 'btn-outline')} onClick={() => onChoose(p.id)}>Choose {p.name}</button>}
            </div>
          </div>
        )
        return recommended && !isCurrent
          ? <div key={p.id} style={{ background: 'var(--sage)', borderRadius: 18, padding: 4, margin: '-12px 0 0' }}>{card}</div>
          : <div key={p.id}>{card}</div>
      })}
    </div>
  )
}
