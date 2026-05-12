import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { CATEGORIES } from '../lib/categories'
import { askClaudeWithImage, extractJson, fileToBase64 } from '../lib/claude'
import CategoryBadge from '../components/CategoryBadge.jsx'

const WORK_DAYS = [1, 4] // lundi (1), jeudi (4)
const SLOTS = ['10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
               '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30',
               '18:00', '18:30']

function weekStartMonday(date) {
  const d = new Date(date)
  const day = d.getDay() || 7
  d.setDate(d.getDate() - (day - 1))
  d.setHours(0, 0, 0, 0)
  return d
}

function addDays(d, n) {
  const c = new Date(d)
  c.setDate(c.getDate() + n)
  return c
}

function isoDate(d) {
  return d.toISOString().slice(0, 10)
}

function timeAdd(t, minutes) {
  const [h, m] = t.split(':').map(Number)
  const total = h * 60 + m + minutes
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export default function Agenda() {
  const [weekRef, setWeekRef] = useState(() => weekStartMonday(new Date()))
  const [rdvs, setRdvs] = useState([])
  const [patients, setPatients] = useState([])
  const [importing, setImporting] = useState(false)
  const [importLog, setImportLog] = useState('')
  const [manualOpen, setManualOpen] = useState(false)

  const workDates = useMemo(() => WORK_DAYS.map((d) => addDays(weekRef, d - 1)), [weekRef])

  useEffect(() => {
    load()
  }, [weekRef])

  async function load() {
    const start = isoDate(workDates[0])
    const end = isoDate(workDates[workDates.length - 1])
    const [{ data: r }, { data: p }] = await Promise.all([
      supabase
        .from('rendez_vous')
        .select('*, patient:patients(id, nom, prenom, categorie)')
        .gte('date_rdv', start)
        .lte('date_rdv', end),
      supabase.from('patients').select('id, nom, prenom, categorie'),
    ])
    setRdvs(r || [])
    setPatients(p || [])
  }

  function rdvAt(date, slot) {
    const iso = isoDate(date)
    return rdvs.find((r) => r.date_rdv === iso && r.heure_debut.slice(0, 5) === slot)
  }

  function dayCount(date) {
    const iso = isoDate(date)
    return rdvs.filter((r) => r.date_rdv === iso && r.statut !== 'annulé').length
  }

  async function handleDoctolibUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setImporting(true)
    setImportLog('Lecture de la capture Doctolib avec Claude…')
    try {
      const b64 = await fileToBase64(file)
      const mediaType = file.type || 'image/png'
      const prompt = `Tu lis une capture d'écran de l'agenda Doctolib d'un cabinet dentaire.
Extrais TOUS les rendez-vous visibles. Pour chaque rendez-vous, renvoie:
- nom (string)
- prenom (string)
- date (YYYY-MM-DD si visible, sinon null)
- heure_debut (HH:MM, 24h)
- duree_minutes (number, par défaut 15)
- type_acte (string court)

Réponds UNIQUEMENT avec un JSON array (pas de markdown, pas de texte autour). Exemple:
[{"nom":"Dupont","prenom":"Marie","date":"2026-05-13","heure_debut":"10:30","duree_minutes":30,"type_acte":"Détartrage"}]`
      const text = await askClaudeWithImage({ prompt, base64Image: b64, mediaType, maxTokens: 2500 })
      const list = extractJson(text)
      if (!Array.isArray(list)) {
        setImportLog('Impossible de lire la capture. Réessaie avec une image plus nette.')
        setImporting(false)
        return
      }
      setImportLog(`Trouvé ${list.length} rendez-vous. Création…`)
      let createdRdv = 0
      let createdPatients = 0
      for (const item of list) {
        if (!item.nom || !item.heure_debut) continue
        const { data: existing } = await supabase
          .from('patients')
          .select('id')
          .ilike('nom', item.nom)
          .ilike('prenom', item.prenom || '')
          .limit(1)
        let patientId = existing?.[0]?.id
        if (!patientId) {
          const { data: created } = await supabase
            .from('patients')
            .insert({ nom: item.nom, prenom: item.prenom || '', categorie: 'A' })
            .select('id')
            .single()
          patientId = created?.id
          if (patientId) createdPatients++
        }
        const dateRdv = item.date || isoDate(workDates[0])
        const dureeMin = Number(item.duree_minutes) || 15
        await supabase.from('rendez_vous').insert({
          patient_id: patientId,
          date_rdv: dateRdv,
          heure_debut: item.heure_debut,
          heure_fin: timeAdd(item.heure_debut, dureeMin),
          type_acte: item.type_acte || '',
          statut: 'planifié',
        })
        createdRdv++
      }
      setImportLog(`✅ ${createdRdv} RDV importés, ${createdPatients} nouveaux patients créés.`)
      load()
    } catch (err) {
      setImportLog(`Erreur: ${err.message}`)
    } finally {
      setImporting(false)
      e.target.value = ''
    }
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Agenda</h1>
          <p className="text-sm text-gray-500">Lundi & Jeudi · 10h – 18h30</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setWeekRef(addDays(weekRef, -7))}
            className="px-3 py-2 text-sm rounded-lg border hover:bg-gray-50"
          >
            ← Semaine préc.
          </button>
          <span className="text-sm font-medium text-navy px-3">
            {workDates[0].toLocaleDateString('fr-FR')} – {workDates[workDates.length - 1].toLocaleDateString('fr-FR')}
          </span>
          <button
            onClick={() => setWeekRef(addDays(weekRef, 7))}
            className="px-3 py-2 text-sm rounded-lg border hover:bg-gray-50"
          >
            Semaine suiv. →
          </button>
        </div>
      </header>

      <div className="flex items-center gap-3 mb-4">
        <label className="px-4 py-2 bg-navy text-white text-sm rounded-lg cursor-pointer hover:bg-navy/90">
          📸 Importer capture Doctolib
          <input type="file" accept="image/*" className="hidden" onChange={handleDoctolibUpload} disabled={importing} />
        </label>
        <button
          onClick={() => setManualOpen(true)}
          className="px-4 py-2 border border-navy text-navy text-sm rounded-lg hover:bg-navy/5"
        >
          + Ajouter RDV manuel
        </button>
        {importing && <span className="text-sm text-gray-500">{importLog}</span>}
        {!importing && importLog && <span className="text-sm text-gray-600">{importLog}</span>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        {workDates.map((d) => (
          <div key={d.toISOString()} className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b flex items-center justify-between bg-cream">
              <div>
                <div className="font-semibold text-navy">
                  {d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                </div>
                <div className="text-xs text-gray-500">Quota: {dayCount(d)} / 15</div>
              </div>
              <div className="flex gap-1">
                {Object.entries(CATEGORIES).map(([k, v]) => {
                  const c = rdvs.filter(
                    (r) => r.date_rdv === isoDate(d) && r.patient?.categorie === k && r.statut !== 'annulé'
                  ).length
                  return (
                    <span
                      key={k}
                      className="text-[10px] px-1.5 py-0.5 rounded font-semibold text-white"
                      style={{ backgroundColor: v.color, opacity: c > 0 ? 1 : 0.3 }}
                    >
                      {k}:{c}
                    </span>
                  )
                })}
              </div>
            </div>
            <div className="divide-y">
              {SLOTS.map((slot) => {
                const rdv = rdvAt(d, slot)
                const cat = rdv?.patient?.categorie
                return (
                  <div key={slot} className="flex items-center px-4 py-1.5 text-sm">
                    <span className="w-14 text-xs text-gray-400">{slot}</span>
                    {rdv ? (
                      <div
                        className="flex-1 flex items-center justify-between rounded px-3 py-1.5"
                        style={{ backgroundColor: (CATEGORIES[cat] || CATEGORIES.E).color + '22' }}
                      >
                        <div className="flex items-center gap-2">
                          {cat && <CategoryBadge cat={cat} />}
                          <span className="font-medium">
                            {rdv.patient?.prenom} {rdv.patient?.nom}
                          </span>
                          <span className="text-xs text-gray-500">{rdv.type_acte}</span>
                        </div>
                        <span className="text-xs text-gray-500">
                          {rdv.heure_debut.slice(0, 5)}–{rdv.heure_fin.slice(0, 5)}
                        </span>
                      </div>
                    ) : (
                      <span className="flex-1 text-xs text-gray-300">— libre —</span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {manualOpen && (
        <ManualRdvDialog
          patients={patients}
          defaultDate={isoDate(workDates[0])}
          onClose={() => setManualOpen(false)}
          onSaved={() => {
            setManualOpen(false)
            load()
          }}
        />
      )}
    </div>
  )
}

function ManualRdvDialog({ patients, defaultDate, onClose, onSaved }) {
  const [form, setForm] = useState({
    patient_id: patients[0]?.id || '',
    date_rdv: defaultDate,
    heure_debut: '10:00',
    duree_minutes: 30,
    type_acte: '',
    notes: '',
    nouveauPatient: false,
    nom: '',
    prenom: '',
  })
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    let patientId = form.patient_id
    if (form.nouveauPatient && form.nom) {
      const { data } = await supabase
        .from('patients')
        .insert({ nom: form.nom, prenom: form.prenom, categorie: 'A' })
        .select('id')
        .single()
      patientId = data?.id
    }
    if (patientId) {
      await supabase.from('rendez_vous').insert({
        patient_id: patientId,
        date_rdv: form.date_rdv,
        heure_debut: form.heure_debut,
        heure_fin: timeAdd(form.heure_debut, Number(form.duree_minutes)),
        type_acte: form.type_acte,
        notes: form.notes,
        statut: 'planifié',
      })
    }
    setSaving(false)
    onSaved()
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-semibold text-navy mb-4">Nouveau RDV</h2>

        <label className="flex items-center gap-2 mb-3 text-sm">
          <input
            type="checkbox"
            checked={form.nouveauPatient}
            onChange={(e) => setForm({ ...form, nouveauPatient: e.target.checked })}
          />
          Nouveau patient
        </label>

        {form.nouveauPatient ? (
          <div className="grid grid-cols-2 gap-2 mb-3">
            <input className="border rounded px-3 py-2 text-sm" placeholder="Nom"
              value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} />
            <input className="border rounded px-3 py-2 text-sm" placeholder="Prénom"
              value={form.prenom} onChange={(e) => setForm({ ...form, prenom: e.target.value })} />
          </div>
        ) : (
          <select
            className="w-full border rounded px-3 py-2 text-sm mb-3"
            value={form.patient_id}
            onChange={(e) => setForm({ ...form, patient_id: e.target.value })}
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.prenom} {p.nom}
              </option>
            ))}
          </select>
        )}

        <div className="grid grid-cols-2 gap-2 mb-3">
          <input type="date" className="border rounded px-3 py-2 text-sm"
            value={form.date_rdv} onChange={(e) => setForm({ ...form, date_rdv: e.target.value })} />
          <input type="time" className="border rounded px-3 py-2 text-sm"
            value={form.heure_debut} onChange={(e) => setForm({ ...form, heure_debut: e.target.value })} />
        </div>

        <div className="grid grid-cols-2 gap-2 mb-3">
          <select className="border rounded px-3 py-2 text-sm"
            value={form.duree_minutes} onChange={(e) => setForm({ ...form, duree_minutes: e.target.value })}>
            <option value={15}>15 min</option>
            <option value={30}>30 min</option>
            <option value={45}>45 min</option>
            <option value={60}>1 h</option>
            <option value={90}>1 h 30</option>
            <option value={120}>2 h</option>
          </select>
          <input className="border rounded px-3 py-2 text-sm" placeholder="Type d'acte"
            value={form.type_acte} onChange={(e) => setForm({ ...form, type_acte: e.target.value })} />
        </div>

        <textarea className="w-full border rounded px-3 py-2 text-sm mb-4" placeholder="Notes"
          value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />

        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 text-sm rounded border">Annuler</button>
          <button onClick={save} disabled={saving} className="px-4 py-2 text-sm rounded bg-navy text-white">
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  )
}
