import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { CATEGORY_ORDER } from '../lib/categories'
import CategoryBadge from '../components/CategoryBadge.jsx'

export default function Patients() {
  const [patients, setPatients] = useState([])
  const [search, setSearch] = useState('')
  const [filterCat, setFilterCat] = useState('all')
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ nom: '', prenom: '', telephone: '', email: '' })

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const { data } = await supabase.from('patients').select('*').order('nom', { ascending: true })
    setPatients(data || [])
  }

  const filtered = patients.filter((p) => {
    if (filterCat !== 'all' && p.categorie !== filterCat) return false
    if (!search) return true
    const q = search.toLowerCase()
    return (
      p.nom?.toLowerCase().includes(q) ||
      p.prenom?.toLowerCase().includes(q) ||
      p.telephone?.toLowerCase().includes(q)
    )
  })

  async function createPatient() {
    if (!form.nom) return
    await supabase.from('patients').insert({ ...form, categorie: 'A' })
    setForm({ nom: '', prenom: '', telephone: '', email: '' })
    setCreating(false)
    load()
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <header className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold text-navy">Patients</h1>
        <button onClick={() => setCreating(true)} className="px-4 py-2 bg-navy text-white text-sm rounded-lg">
          + Nouveau patient
        </button>
      </header>

      <div className="flex flex-wrap gap-2 mb-4 items-center">
        <input
          type="text"
          placeholder="Recherche nom, prénom, téléphone…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 min-w-[200px] border rounded-lg px-3 py-2 text-sm"
        />
        <div className="flex gap-1">
          <button
            onClick={() => setFilterCat('all')}
            className={`px-3 py-1.5 text-xs rounded-lg ${
              filterCat === 'all' ? 'bg-navy text-white' : 'bg-white border'
            }`}
          >
            Tous
          </button>
          {CATEGORY_ORDER.map((c) => (
            <button
              key={c}
              onClick={() => setFilterCat(c)}
              className={`px-3 py-1.5 text-xs rounded-lg ${
                filterCat === c ? 'bg-navy text-white' : 'bg-white border'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-cream text-left text-xs text-gray-500 uppercase">
            <tr>
              <th className="px-4 py-3">Patient</th>
              <th className="px-4 py-3">Cat.</th>
              <th className="px-4 py-3">Téléphone</th>
              <th className="px-4 py-3">Mutuelle</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((p) => (
              <tr key={p.id} className="hover:bg-cream/60">
                <td className="px-4 py-3">
                  <Link to={`/patients/${p.id}`} className="font-medium text-navy hover:underline">
                    {p.prenom} {p.nom}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <CategoryBadge cat={p.categorie} />
                </td>
                <td className="px-4 py-3 text-gray-600">{p.telephone || '—'}</td>
                <td className="px-4 py-3 text-gray-600">{p.mutuelle || '—'}</td>
                <td className="px-4 py-3 text-right">
                  <Link to={`/patients/${p.id}`} className="text-xs text-navy hover:underline">
                    Détails →
                  </Link>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400 text-sm">
                  Aucun patient.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {creating && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={() => setCreating(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-navy mb-4">Nouveau patient</h2>
            <div className="grid grid-cols-2 gap-2 mb-3">
              <input className="border rounded px-3 py-2 text-sm" placeholder="Nom"
                value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} />
              <input className="border rounded px-3 py-2 text-sm" placeholder="Prénom"
                value={form.prenom} onChange={(e) => setForm({ ...form, prenom: e.target.value })} />
            </div>
            <input className="w-full border rounded px-3 py-2 text-sm mb-2" placeholder="Téléphone"
              value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} />
            <input className="w-full border rounded px-3 py-2 text-sm mb-4" placeholder="Email"
              value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <div className="flex justify-end gap-2">
              <button onClick={() => setCreating(false)} className="px-4 py-2 text-sm rounded border">Annuler</button>
              <button onClick={createPatient} className="px-4 py-2 text-sm rounded bg-navy text-white">Créer</button>
            </div>
            <p className="text-xs text-gray-400 mt-3">Catégorie A par défaut pour un nouveau patient.</p>
          </div>
        </div>
      )}
    </div>
  )
}
