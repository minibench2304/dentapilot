import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { CATEGORIES, CATEGORY_ORDER } from '../lib/categories'
import CategoryBadge from '../components/CategoryBadge.jsx'
import { useAuth } from '../lib/auth.jsx'

export default function PatientDetail() {
  const { id } = useParams()
  const { isDentiste } = useAuth()
  const [patient, setPatient] = useState(null)
  const [rdvs, setRdvs] = useState([])
  const [devis, setDevis] = useState([])
  const [reglements, setReglements] = useState([])

  useEffect(() => {
    load()
  }, [id])

  async function load() {
    const [{ data: p }, { data: r }, { data: d }, { data: rg }] = await Promise.all([
      supabase.from('patients').select('*').eq('id', id).single(),
      supabase.from('rendez_vous').select('*').eq('patient_id', id).order('date_rdv', { ascending: false }),
      supabase.from('devis').select('*').eq('patient_id', id).order('date_devis', { ascending: false }),
      supabase.from('reglements').select('*').eq('patient_id', id).order('created_at', { ascending: false }),
    ])
    setPatient(p)
    setRdvs(r || [])
    setDevis(d || [])
    setReglements(rg || [])
  }

  async function updatePatient(updates) {
    await supabase.from('patients').update(updates).eq('id', id)
    load()
  }

  if (!patient) return <div className="p-8">Chargement…</div>

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <Link to="/patients" className="text-sm text-navy hover:underline">← Retour aux patients</Link>

      <header className="mt-3 mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-navy flex items-center gap-3">
            {patient.prenom} {patient.nom}
            <CategoryBadge cat={patient.categorie} size="lg" />
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {patient.date_naissance && `Né(e) le ${new Date(patient.date_naissance).toLocaleDateString('fr-FR')} · `}
            {patient.telephone} {patient.email && `· ${patient.email}`}
          </p>
        </div>
        <div className="flex gap-1">
          {CATEGORY_ORDER.map((c) => (
            <button
              key={c}
              onClick={() => updatePatient({ categorie: c })}
              className="px-3 py-1.5 text-xs rounded-lg font-semibold text-white"
              style={{
                backgroundColor: CATEGORIES[c].color,
                opacity: patient.categorie === c ? 1 : 0.4,
              }}
            >
              {c}
            </button>
          ))}
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-navy mb-4">Informations</h2>
          <FieldRow label="Téléphone" value={patient.telephone}
            onSave={(v) => updatePatient({ telephone: v })} />
          <FieldRow label="Email" value={patient.email}
            onSave={(v) => updatePatient({ email: v })} />
          <FieldRow label="Mutuelle" value={patient.mutuelle}
            onSave={(v) => updatePatient({ mutuelle: v })} />
          <FieldRow label="Option" value={patient.mutuelle_option}
            onSave={(v) => updatePatient({ mutuelle_option: v })} />
          <label className="flex items-center gap-2 text-sm mt-3">
            <input
              type="checkbox"
              checked={patient.a_surcomplementaire}
              onChange={(e) => updatePatient({ a_surcomplementaire: e.target.checked })}
            />
            Surcomplémentaire
          </label>
          <FieldRow label="Notes" value={patient.notes} multiline
            onSave={(v) => updatePatient({ notes: v })} />
        </section>

        <section className="bg-white rounded-xl shadow-sm p-6 lg:col-span-2">
          <h2 className="font-semibold text-navy mb-4">Historique RDV</h2>
          {rdvs.length === 0 ? (
            <p className="text-sm text-gray-400">Aucun RDV.</p>
          ) : (
            <ul className="space-y-2">
              {rdvs.map((r) => (
                <li key={r.id} className="text-sm flex items-center justify-between border-b pb-2">
                  <div>
                    <span className="font-medium">
                      {new Date(r.date_rdv).toLocaleDateString('fr-FR')} · {r.heure_debut.slice(0, 5)}
                    </span>
                    <span className="text-gray-500 ml-2">{r.type_acte}</span>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    r.statut === 'honoré' ? 'bg-green-100 text-green-800' :
                    r.statut === 'annulé' ? 'bg-red-100 text-red-800' :
                    'bg-gray-100 text-gray-700'
                  }`}>{r.statut}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {isDentiste && (
          <section className="bg-white rounded-xl shadow-sm p-6 lg:col-span-2">
            <h2 className="font-semibold text-navy mb-4">Devis</h2>
            {devis.length === 0 ? (
              <p className="text-sm text-gray-400">Aucun devis.</p>
            ) : (
              <ul className="space-y-2">
                {devis.map((d) => (
                  <li key={d.id} className="text-sm flex items-center justify-between border-b pb-2">
                    <div>
                      <span className="font-medium">{new Date(d.date_devis).toLocaleDateString('fr-FR')}</span>
                      <span className="text-gray-500 ml-2">
                        Total {Number(d.montant_total).toFixed(2)} € · RAC {Number(d.reste_a_charge).toFixed(2)} €
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {d.categorie_suggeree && <CategoryBadge cat={d.categorie_suggeree} />}
                      <span className="text-xs">{d.statut}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="bg-white rounded-xl shadow-sm p-6 lg:col-span-3">
          <h2 className="font-semibold text-navy mb-4">Règlements</h2>
          {reglements.length === 0 ? (
            <p className="text-sm text-gray-400">Aucun règlement.</p>
          ) : (
            <ul className="space-y-2">
              {reglements.map((r) => (
                <li key={r.id} className="text-sm flex items-center justify-between border-b pb-2">
                  <div>
                    <span className="font-medium">{Number(r.montant).toFixed(2)} €</span>
                    <span className="text-gray-500 ml-2">{r.type}</span>
                  </div>
                  <span className="text-xs text-gray-500">
                    {r.statut_cheque ? `${r.statut_cheque} · échéance ${r.date_echeance_depot || '—'}` : '—'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

function FieldRow({ label, value, onSave, multiline }) {
  const [v, setV] = useState(value || '')
  useEffect(() => setV(value || ''), [value])
  return (
    <div className="mb-3">
      <label className="block text-xs text-gray-500 mb-1">{label}</label>
      {multiline ? (
        <textarea
          className="w-full border rounded px-2 py-1.5 text-sm"
          value={v}
          onChange={(e) => setV(e.target.value)}
          onBlur={() => v !== (value || '') && onSave(v)}
          rows={2}
        />
      ) : (
        <input
          className="w-full border rounded px-2 py-1.5 text-sm"
          value={v}
          onChange={(e) => setV(e.target.value)}
          onBlur={() => v !== (value || '') && onSave(v)}
        />
      )}
    </div>
  )
}
