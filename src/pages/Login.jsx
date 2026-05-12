import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()

  const choose = (role) => {
    login(role)
    navigate('/')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-cream">
      <div className="bg-white rounded-2xl shadow-lg p-10 w-full max-w-md">
        <h1 className="text-3xl font-semibold text-navy">DentaPilot</h1>
        <p className="text-gray-500 mt-2">Choisissez votre profil pour commencer.</p>

        <div className="mt-8 space-y-3">
          <button
            onClick={() => choose('dentiste')}
            className="w-full py-3 px-4 rounded-lg bg-navy text-white font-medium hover:bg-navy/90"
          >
            Dentiste — accès total
          </button>
          <button
            onClick={() => choose('assistante')}
            className="w-full py-3 px-4 rounded-lg border border-navy text-navy font-medium hover:bg-navy/5"
          >
            Assistante — accès limité
          </button>
        </div>

        <p className="text-xs text-gray-400 mt-6">
          L'assistante n'accède pas aux devis ni aux marges.
        </p>
      </div>
    </div>
  )
}
