import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { CATEGORIES, CATEGORY_ORDER, DAILY_QUOTAS } from '../lib/categories'
import CategoryBadge from '../components/CategoryBadge.jsx'

function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

export default function Dashboard() {
  const [tasks, setTasks] = useState([])
  const [cheques, setCheques] = useState([])
  const [quotas, setQuotas] = useState({ A: 0, B: 0, C: 0, D: 0, E: 0 })
  const [devisEnAttente, setDevisEnAttente] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    const today = todayISO()

    const [{ data: tachesData }, { data: chequesData }, { data: rdvData }, { data: devisData }] =
      await Promise.all([
        supabase.from('taches').select('*').eq('fait', false).order('date_echeance', { ascending: true }),
        supabase
          .from('reglements')
          .select('*, patient:patients(nom, prenom)')
          .eq('type', 'chèque')
          .in('statut_cheque', ['a_deposer', 'en_attente'])
          .lte('date_echeance_depot', today)
          .order('date_echeance_depot', { ascending: true }),
        supabase
          .from('rendez_vous')
          .select('*, patient:patients(categorie)')
          .eq('date_rdv', today)
          .neq('statut', 'annulé'),
        supabase
          .from('devis')
          .select('*, patient:patients(nom, prenom)')
          .eq('statut', 'en_attente')
          .order('created_at', { ascending: false })
          .limit(5),
      ])

    setTasks(tachesData || [])
    setCheques(chequesData || [])
    setDevisEnAttente(devisData || [])

    const counts = { A: 0, B: 0, C: 0, D: 0, E: 0 }
    ;(rdvData || []).forEach((r) => {
      const cat = r.patient?.categorie || 'E'
      counts[cat] = (counts[cat] || 0) + 1
    })
    setQuotas(counts)
    setLoading(false)
  }

  async function toggleTask(id, fait) {
    await supabase.from('taches').update({ fait: !fait }).eq('id', id)
    load()
  }

  const totalToday = Object.values(quotas).reduce((a, b) => a + b, 0)
  const imbalance = totalToday > 0 && (quotas.E > totalToday * 0.5 || quotas.A === 0)

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-navy">Tableau de bord</h1>
        <p className="text-sm text-gray-500">
          {new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </header>

      {imbalance && (
        <div className="mb-4 rounded-lg border border-orange-300 bg-orange-50 px-4 py-3 text-sm text-orange-800">
          ⚠️ Déséquilibre détecté aujourd'hui — trop de catégorie E ou aucun cas A. Pensez à équilibrer le planning.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-navy mb-4">Quotas journaliers</h2>
          <div className="space-y-3">
            {CATEGORY_ORDER.map((cat) => {
              const count = quotas[cat] || 0
              const target = DAILY_QUOTAS[cat]
              const pct = Math.min(100, (count / Math.max(target, 1)) * 100)
              return (
                <div key={cat}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <CategoryBadge cat={cat} />
                      <span className="text-xs text-gray-500">{CATEGORIES[cat].description}</span>
                    </div>
                    <span className="text-sm font-medium">
                      {count} / {target}
                    </span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: CATEGORIES[cat].color }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
          <div className="mt-6 flex items-center justify-between text-sm">
            <span className="text-gray-500">Total patients aujourd'hui</span>
            <span className="font-semibold text-navy text-lg">{totalToday} / 15</span>
          </div>
        </section>

        <section className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-navy mb-4">Chèques à déposer</h2>
          {loading ? (
            <p className="text-sm text-gray-400">Chargement…</p>
          ) : cheques.length === 0 ? (
            <p className="text-sm text-gray-400">Aucun chèque en attente.</p>
          ) : (
            <ul className="space-y-2">
              {cheques.map((c) => (
                <li key={c.id} className="flex items-center justify-between text-sm border-b pb-2">
                  <div>
                    <div className="font-medium">
                      {c.patient?.prenom} {c.patient?.nom}
                    </div>
                    <div className="text-xs text-gray-500">
                      Échéance {c.date_echeance_depot ? new Date(c.date_echeance_depot).toLocaleDateString('fr-FR') : '—'}
                    </div>
                  </div>
                  <span className="font-semibold">{Number(c.montant).toFixed(2)} €</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white rounded-xl shadow-sm p-6 lg:col-span-2">
          <h2 className="font-semibold text-navy mb-4">Tâches du jour</h2>
          {loading ? (
            <p className="text-sm text-gray-400">Chargement…</p>
          ) : tasks.length === 0 ? (
            <p className="text-sm text-gray-400">Aucune tâche en cours.</p>
          ) : (
            <ul className="space-y-2">
              {tasks.map((t) => (
                <li key={t.id} className="flex items-start gap-3 text-sm border-b pb-2">
                  <input
                    type="checkbox"
                    checked={t.fait}
                    onChange={() => toggleTask(t.id, t.fait)}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <div className="font-medium">{t.titre}</div>
                    {t.description && <div className="text-xs text-gray-500">{t.description}</div>}
                  </div>
                  {t.date_echeance && (
                    <div className="text-xs text-gray-400">
                      {new Date(t.date_echeance).toLocaleDateString('fr-FR')}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-navy mb-4">Devis en attente</h2>
          {loading ? (
            <p className="text-sm text-gray-400">Chargement…</p>
          ) : devisEnAttente.length === 0 ? (
            <p className="text-sm text-gray-400">Aucun devis en attente.</p>
          ) : (
            <ul className="space-y-2">
              {devisEnAttente.map((d) => (
                <li key={d.id} className="flex items-center justify-between text-sm border-b pb-2">
                  <div>
                    <div className="font-medium">
                      {d.patient?.prenom} {d.patient?.nom}
                    </div>
                    <div className="text-xs text-gray-500">
                      {new Date(d.date_devis).toLocaleDateString('fr-FR')}
                    </div>
                  </div>
                  <span className="font-semibold">{Number(d.montant_total).toFixed(2)} €</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
