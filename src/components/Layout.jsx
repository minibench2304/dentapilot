import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'

const NAV_ITEMS = [
  { to: '/', label: 'Tableau de bord', icon: '📊' },
  { to: '/agenda', label: 'Agenda', icon: '📅' },
  { to: '/patients', label: 'Patients', icon: '👤' },
  { to: '/devis', label: 'Devis', icon: '📄', dentisteOnly: true },
  { to: '/reglements', label: 'Règlements', icon: '💶' },
]

export default function Layout() {
  const { role, isDentiste, logout } = useAuth()
  const navigate = useNavigate()

  return (
    <div className="flex min-h-screen">
      <aside className="w-60 bg-navy text-white flex flex-col">
        <div className="px-6 py-6 border-b border-white/10">
          <h1 className="text-xl font-semibold tracking-wide">DentaPilot</h1>
          <p className="text-xs text-white/60 mt-1">
            {isDentiste ? 'Dr. Dentiste' : 'Assistante'}
          </p>
        </div>
        <nav className="flex-1 py-4">
          {NAV_ITEMS.filter((n) => !n.dentisteOnly || isDentiste).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-6 py-3 text-sm transition-colors ${
                  isActive ? 'bg-white/10 text-white border-l-4 border-white' : 'text-white/80 hover:bg-white/5'
                }`
              }
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="px-6 py-4 border-t border-white/10 text-xs text-white/60">
          <button
            className="hover:text-white"
            onClick={() => {
              logout()
              navigate('/login')
            }}
          >
            Déconnexion
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto bg-cream">
        <Outlet />
      </main>
    </div>
  )
}
