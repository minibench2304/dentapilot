import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { askClaudeWithPdf, extractJson, fileToBase64 } from '../lib/claude'
import { CCAM, calculerRemboursement, dureeActeMinutes } from '../lib/ccam'
import { categoryFromTauxHoraire, CATEGORY_ORDER, CATEGORIES } from '../lib/categories'
import CategoryBadge from '../components/CategoryBadge.jsx'

export default function Devis() {
  const [patients, setPatients] = useState([])
  const [devisList, setDevisList] = useState([])
  const [selectedPatient, setSelectedPatient] = useState('')
  const [actes, setActes] = useState([])
  const [mode, setMode] = useState('estimation') // estimation | definitif
  const [pourcentage, setPourcentage] = useState(300)
  const [forfaits, setForfaits] = useState({})
  const [parsing, setParsing] = useState(false)
  const [log, setLog] = useState('')

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const [{ data: p }, { data: d }] = await Promise.all([
      supabase.from('patients').select('id, nom, prenom, mutuelle, mutuelle_option, a_surcomplementaire').order('nom'),
      supabase.from('devis').select('*, patient:patients(nom, prenom)').order('created_at', { ascending: false }).limit(20),
    ])
    setPatients(p || [])
    setDevisList(d || [])
    if (!selectedPatient && p?.[0]) setSelectedPatient(p[0].id)
  }

  async function handleLogosUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setParsing(true)
    setLog('Lecture du devis Logos avec Claude…')
    try {
      const b64 = await fileToBase64(file)
      const codesList = Object.keys(CCAM).join(', ')
      const prompt = `Tu lis un devis dentaire au format Logos.
Extrais TOUS les actes ligne par ligne. Pour chaque acte:
- code (string, code CCAM. Codes connus: ${codesList})
- libelle (string)
- dent (string, numéro de dent ou "")
- honoraires (number, total honoraires HT pour la ligne en euros)
- quantite (number, défaut 1)

Réponds UNIQUEMENT avec un JSON array. Exemple:
[{"code":"HBLD403","libelle":"Couronne céramo-céramique","dent":"11","honoraires":650,"quantite":1}]`
      const text = await askClaudeWithPdf({ prompt, base64Pdf: b64, maxTokens: 3000 })
      const list = extractJson(text)
      if (!Array.isArray(list)) {
        setLog('Extraction impossible — utilisez le mode manuel.')
        return
      }
      setActes(list.map(normalizeActe))
      setLog(`✅ ${list.length} actes extraits.`)
    } catch (err) {
      setLog(`Erreur: ${err.message}`)
    } finally {
      setParsing(false)
      e.target.value = ''
    }
  }

  async function handleMutuellePdf(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setParsing(true)
    setLog('Lecture du retour mutuelle…')
    try {
      const b64 = await fileToBase64(file)
      const prompt = `Tu lis un retour de devis envoyé par une mutuelle dentaire (montants définitifs).
Pour chaque ligne d'acte, extrais:
- code (string code CCAM)
- libelle (string)
- honoraires (number)
- secu (number, remboursement Sécurité Sociale)
- mutuelle (number, remboursement mutuelle final)
- rac (number, reste à charge patient)

Réponds UNIQUEMENT avec un JSON array.`
      const text = await askClaudeWithPdf({ prompt, base64Pdf: b64, maxTokens: 3000 })
      const list = extractJson(text)
      if (!Array.isArray(list)) {
        setLog('Lecture impossible.')
        return
      }
      setMode('definitif')
      setActes(list.map((a) => ({
        code: a.code || '',
        libelle: a.libelle || CCAM[a.code]?.libelle || '',
        dent: '',
        honoraires: Number(a.honoraires) || 0,
        secu: Number(a.secu) || 0,
        mutuelle: Number(a.mutuelle) || 0,
        rac: Number(a.rac) || 0,
        quantite: 1,
      })))
      setLog(`✅ ${list.length} lignes importées (montants définitifs).`)
    } catch (err) {
      setLog(`Erreur: ${err.message}`)
    } finally {
      setParsing(false)
      e.target.value = ''
    }
  }

  function normalizeActe(a) {
    const code = a.code || ''
    const entry = CCAM[code]
    return {
      code,
      libelle: a.libelle || entry?.libelle || '',
      dent: a.dent || '',
      honoraires: Number(a.honoraires) || entry?.honorairesIndicatifs || entry?.plafond || 0,
      quantite: Number(a.quantite) || 1,
    }
  }

  function computeLine(a) {
    if (mode === 'definitif') {
      return { secu: a.secu || 0, mutuelle: a.mutuelle || 0, rac: a.rac || 0 }
    }
    const forfait = forfaits[a.code] || 0
    return calculerRemboursement({
      code: a.code,
      honoraires: a.honoraires,
      pourcentageMutuelle: pourcentage,
      forfaitMutuelle: forfait,
    })
  }

  const totals = actes.reduce(
    (acc, a) => {
      const c = computeLine(a)
      acc.honoraires += a.honoraires * a.quantite
      acc.secu += c.secu * a.quantite
      acc.mutuelle += c.mutuelle * a.quantite
      acc.rac += c.rac * a.quantite
      acc.duree += dureeActeMinutes(a.code) * a.quantite
      return acc
    },
    { honoraires: 0, secu: 0, mutuelle: 0, rac: 0, duree: 0 }
  )

  const tauxHoraire = totals.duree > 0 ? (totals.honoraires / (totals.duree / 60)) : 0
  const categorieSuggeree = totals.duree > 0 ? categoryFromTauxHoraire(tauxHoraire) : null

  async function saveDevis() {
    if (!selectedPatient) return
    const actesPersist = actes.map((a) => ({ ...a, ...computeLine(a) }))
    await supabase.from('devis').insert({
      patient_id: selectedPatient,
      date_devis: new Date().toISOString().slice(0, 10),
      actes_json: actesPersist,
      montant_total: round2(totals.honoraires),
      montant_secu: round2(totals.secu),
      montant_mutuelle: round2(totals.mutuelle),
      reste_a_charge: round2(totals.rac),
      categorie_suggeree: categorieSuggeree,
      statut: 'en_attente',
    })
    setLog('✅ Devis enregistré.')
    setActes([])
    load()
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-navy">Devis</h1>
        <p className="text-sm text-gray-500">Lecture automatique Logos + calcul mutuelle.</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-navy mb-4">Nouveau devis</h2>

          <div className="flex flex-wrap gap-2 mb-4">
            <label className="px-4 py-2 bg-navy text-white text-sm rounded-lg cursor-pointer hover:bg-navy/90">
              📄 PDF Logos
              <input type="file" accept="application/pdf" className="hidden" onChange={handleLogosUpload} disabled={parsing} />
            </label>
            <label className="px-4 py-2 border border-navy text-navy text-sm rounded-lg cursor-pointer hover:bg-navy/5">
              📥 Retour mutuelle (PDF)
              <input type="file" accept="application/pdf" className="hidden" onChange={handleMutuellePdf} disabled={parsing} />
            </label>
            <button onClick={() => setActes([...actes, { code: '', libelle: '', dent: '', honoraires: 0, quantite: 1 }])}
              className="px-4 py-2 border text-sm rounded-lg">
              + Ligne manuelle
            </button>
          </div>
          {log && <p className="text-xs text-gray-600 mb-2">{log}</p>}

          <div className="flex flex-wrap gap-3 mb-4 items-center text-sm">
            <select className="border rounded px-3 py-2" value={selectedPatient} onChange={(e) => setSelectedPatient(e.target.value)}>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.prenom} {p.nom}{p.mutuelle ? ` · ${p.mutuelle}` : ''}</option>
              ))}
            </select>
            <select className="border rounded px-3 py-2" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="estimation">Mode estimation (tableau garanties)</option>
              <option value="definitif">Mode définitif (retour mutuelle)</option>
            </select>
            {mode === 'estimation' && (
              <label className="flex items-center gap-2">
                Option mutuelle:
                <input type="number" className="border rounded px-2 py-1 w-20"
                  value={pourcentage} onChange={(e) => setPourcentage(Number(e.target.value))} /> % BR
              </label>
            )}
          </div>

          {actes.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-gray-500 uppercase border-b">
                  <tr>
                    <th className="text-left py-2 pr-2">Code</th>
                    <th className="text-left py-2 pr-2">Libellé</th>
                    <th className="text-left py-2 pr-2">Dent</th>
                    <th className="text-right py-2 pr-2">Hon.</th>
                    <th className="text-right py-2 pr-2">Sécu</th>
                    <th className="text-right py-2 pr-2">Mutuelle</th>
                    <th className="text-right py-2 pr-2">RAC</th>
                    <th className="text-right py-2">Forfait</th>
                  </tr>
                </thead>
                <tbody>
                  {actes.map((a, i) => {
                    const c = computeLine(a)
                    return (
                      <tr key={i} className="border-b">
                        <td className="py-1 pr-2">
                          <input className="border rounded px-2 py-1 w-24 text-xs"
                            value={a.code}
                            onChange={(e) => updateActe(i, { code: e.target.value.toUpperCase() })} />
                        </td>
                        <td className="py-1 pr-2">
                          <input className="border rounded px-2 py-1 w-full text-xs"
                            value={a.libelle}
                            onChange={(e) => updateActe(i, { libelle: e.target.value })} />
                        </td>
                        <td className="py-1 pr-2">
                          <input className="border rounded px-2 py-1 w-16 text-xs"
                            value={a.dent}
                            onChange={(e) => updateActe(i, { dent: e.target.value })} />
                        </td>
                        <td className="py-1 pr-2 text-right">
                          <input type="number" className="border rounded px-2 py-1 w-24 text-xs text-right"
                            value={a.honoraires}
                            onChange={(e) => updateActe(i, { honoraires: Number(e.target.value) })} />
                        </td>
                        <td className="py-1 pr-2 text-right text-xs">{c.secu.toFixed(2)} €</td>
                        <td className="py-1 pr-2 text-right text-xs">{c.mutuelle.toFixed(2)} €</td>
                        <td className="py-1 pr-2 text-right text-xs font-semibold">{c.rac.toFixed(2)} €</td>
                        <td className="py-1 text-right">
                          {mode === 'estimation' && CCAM[a.code]?.panier === 'hn' && (
                            <input type="number" className="border rounded px-2 py-1 w-20 text-xs text-right"
                              placeholder="forfait €"
                              value={forfaits[a.code] || 0}
                              onChange={(e) => setForfaits({ ...forfaits, [a.code]: Number(e.target.value) })} />
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="font-semibold text-sm">
                    <td colSpan={3} className="pt-3">Total</td>
                    <td className="pt-3 text-right">{totals.honoraires.toFixed(2)} €</td>
                    <td className="pt-3 text-right">{totals.secu.toFixed(2)} €</td>
                    <td className="pt-3 text-right">{totals.mutuelle.toFixed(2)} €</td>
                    <td className="pt-3 text-right text-navy">{totals.rac.toFixed(2)} €</td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {actes.length > 0 && (
            <div className="mt-6 flex items-center justify-between bg-cream rounded-lg p-4">
              <div className="text-sm">
                <div className="text-gray-500">Durée estimée: <span className="font-semibold">{Math.round(totals.duree)} min</span></div>
                <div className="text-gray-500">Taux horaire: <span className="font-semibold">{tauxHoraire.toFixed(0)} €/h</span></div>
              </div>
              {categorieSuggeree && (
                <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-500">Catégorie suggérée:</span>
                  <CategoryBadge cat={categorieSuggeree} size="lg" />
                </div>
              )}
              <button onClick={saveDevis} className="px-4 py-2 bg-navy text-white text-sm rounded-lg">
                Enregistrer le devis
              </button>
            </div>
          )}
        </section>

        <section className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-navy mb-4">Devis récents</h2>
          {devisList.length === 0 ? (
            <p className="text-sm text-gray-400">Aucun devis.</p>
          ) : (
            <ul className="space-y-2">
              {devisList.map((d) => (
                <li key={d.id} className="text-sm border-b pb-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{d.patient?.prenom} {d.patient?.nom}</span>
                    {d.categorie_suggeree && <CategoryBadge cat={d.categorie_suggeree} />}
                  </div>
                  <div className="text-xs text-gray-500">
                    {new Date(d.date_devis).toLocaleDateString('fr-FR')} · Total {Number(d.montant_total).toFixed(2)} € · RAC {Number(d.reste_a_charge).toFixed(2)} €
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )

  function updateActe(i, patch) {
    setActes((a) => a.map((x, idx) => (idx === i ? { ...x, ...patch } : x)))
  }
}

function round2(n) {
  return Math.round(n * 100) / 100
}
