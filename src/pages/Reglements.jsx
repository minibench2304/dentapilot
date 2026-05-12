import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'

const TYPES = ['CB', 'chèque', 'espèces', 'tiers_payant_secu', 'tiers_payant_mutuelle']
const STATUTS_CHEQUE = ['en_attente', 'a_deposer', 'depose', 'encaisse']

function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

export default function Reglements() {
  const [reglements, setReglements] = useState([])
  const [patients, setPatients] = useState([])
  const [adding, setAdding] = useState(false)
  const [filter, setFilter] = useState('all')
  const [form, setForm] = useState({
    patient_id: '',
    montant: '',
    type: 'CB',
    statut_cheque: '',
    date_echeance_depot: '',
  })

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const [{ data: r }, { data: p }] = await Promise.all([
      supabase
        .from('reglements')
        .select('*, patient:patients(nom, prenom)')
        .order('created_at', { ascending: false }),
      supabase.from('patients').select('id, nom, prenom').order('nom'),
    ])
    setReglements(r || [])
    setPatients(p || [])
    if (!form.patient_id && p?.[0]) setForm((f) => ({ ...f, patient_id: p[0].id }))
  }

  const filtered = useMemo(() => {
    if (filter === 'all') return reglements
    if (filter === 'a_deposer') {
      return reglements.filter((r) => r.type === 'chèque' && ['a_deposer', 'en_attente'].includes(r.statut_cheque))
    }
    if (filter === 'encaisse') return reglements.filter((r) => r.statut_cheque === 'encaisse' || r.type !== 'chèque')
    return reglements
  }, [reglements, filter])

  const stats = useMemo(() => {
    let encaisse = 0
    let aDeposer = 0
    let enAttente = 0
    for (const r of reglements) {
      const m = Number(r.montant) || 0
      if (r.type !== 'chèque') {
        encaisse += m
        continue
      }
      if (r.statut_cheque === 'encaisse' || r.statut_cheque === 'depose') encaisse += m
      else if (r.statut_cheque === 'a_deposer') aDeposer += m
      else enAttente += m
    }
    return { encaisse, aDeposer, enAttente }
  }, [reglements])

  async function save() {
    if (!form.patient_id || !form.montant) return
    const payload = {
      patient_id: form.patient_id,
      montant: Number(form.montant),
      type: form.type,
      statut_cheque: form.type === 'chèque' ? form.statut_cheque || 'en_attente' : null,
      date_echeance_depot: form.type === 'chèque' ? form.date_echeance_depot || null : null,
    }
    await supabase.from('reglements').insert(payload)
    if (payload.type === 'chèque' && payload.date_echeance_depot) {
      await supabase.from('taches').insert({
        titre: `Déposer chèque`,
        description: `Chèque ${payload.montant} €`,
        type: 'cheque_a_deposer',
        date_echeance: payload.date_echeance_depot,
        patient_id: form.patient_id,
      })
    }
    setAdding(false)
    setForm({ ...form, montant: '', date_echeance_depot: '' })
    load()
  }

  async function updateStatut(id, statut_cheque) {
    await supabase.from('reglements').update({ statut_cheque }).eq('id', id)
    load()
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Règlements</h1>
          <p className="text-sm text-gray-500">CA encaissé, chèques en attente et à déposer.</p>
        </div>
        <button onClick={() => setAdding(true)} className="px-4 py-2 bg-navy text-white text-sm rounded-lg">
          + Règlement
        </button>
      </header>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <StatCard label="Encaissé" value={stats.encaisse} color="#16a34a" />
        <StatCard label="À déposer" value={stats.aDeposer} color="#ca8a04" />
        <StatCard label="En attente" value={stats.enAttente} color="#dc2626" />
      </div>

      <div className="flex gap-2 mb-4">
        <FilterBtn active={filter === 'all'} onClick={() => setFilter('all')}>Tous</FilterBtn>
        <FilterBtn active={filter === 'a_deposer'} onClick={() => setFilter('a_deposer')}>Chèques à déposer</FilterBtn>
        <FilterBtn active={filter === 'encaisse'} onClick={() => setFilter('encaisse')}>Encaissés</FilterBtn>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-cream text-xs text-gray-500 uppercase text-left">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Patient</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Montant</th>
              <th className="px-4 py-3">Statut chèque</th>
              <th className="px-4 py-3">Échéance dépôt</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((r) => (
              <tr key={r.id} className="hover:bg-cream/60">
                <td className="px-4 py-2 text-gray-600">
                  {new Date(r.created_at).toLocaleDateString('fr-FR')}
                </td>
                <td className="px-4 py-2 font-medium">
                  {r.patient?.prenom} {r.patient?.nom}
                </td>
                <td className="px-4 py-2 text-gray-600">{r.type}</td>
                <td className="px-4 py-2 font-semibold">{Number(r.montant).toFixed(2)} €</td>
                <td className="px-4 py-2">
                  {r.type === 'chèque' ? (
                    <select
                      className="border rounded px-2 py-1 text-xs"
                      value={r.statut_cheque || 'en_attente'}
                      onChange={(e) => updateStatut(r.id, e.target.value)}
                    >
                      {STATUTS_CHEQUE.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-gray-400">—</span>
                  )}
                </td>
                <td className="px-4 py-2 text-gray-600">
                  {r.date_echeance_depot ? new Date(r.date_echeance_depot).toLocaleDateString('fr-FR') : '—'}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={6} className="text-center text-gray-400 py-8">Aucun règlement.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {adding && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={() => setAdding(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-navy mb-4">Nouveau règlement</h2>
            <select className="w-full border rounded px-3 py-2 text-sm mb-2"
              value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })}>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.prenom} {p.nom}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <input className="border rounded px-3 py-2 text-sm" type="number" placeholder="Montant €"
                value={form.montant} onChange={(e) => setForm({ ...form, montant: e.target.value })} />
              <select className="border rounded px-3 py-2 text-sm"
                value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            {form.type === 'chèque' && (
              <div className="grid grid-cols-2 gap-2 mb-4">
                <select className="border rounded px-3 py-2 text-sm"
                  value={form.statut_cheque} onChange={(e) => setForm({ ...form, statut_cheque: e.target.value })}>
                  <option value="">Statut chèque…</option>
                  {STATUTS_CHEQUE.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input type="date" className="border rounded px-3 py-2 text-sm"
                  value={form.date_echeance_depot}
                  onChange={(e) => setForm({ ...form, date_echeance_depot: e.target.value })} />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button onClick={() => setAdding(false)} className="px-4 py-2 text-sm rounded border">Annuler</button>
              <button onClick={save} className="px-4 py-2 text-sm rounded bg-navy text-white">Enregistrer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ label, value, color }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-5">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-2xl font-semibold mt-1" style={{ color }}>{Number(value).toFixed(2)} €</div>
    </div>
  )
}

function FilterBtn({ active, onClick, children }) {
  return (
    <button onClick={onClick} className={`px-3 py-1.5 text-xs rounded-lg ${active ? 'bg-navy text-white' : 'bg-white border'}`}>
      {children}
    </button>
  )
}
