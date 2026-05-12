import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'

export default function RequireAuth({ children, dentisteOnly }) {
  const { role, isDentiste } = useAuth()
  if (!role) return <Navigate to="/login" replace />
  if (dentisteOnly && !isDentiste) return <Navigate to="/" replace />
  return children
}
