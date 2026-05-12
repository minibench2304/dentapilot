// Base CCAM principale utilisée pour le calcul des devis et l'extraction Claude.
// BR = base remboursement Sécu, plafond = honoraires plafonnés panier 100% santé.
export const CCAM = {
  HBLD403: { libelle: 'Couronne céramo-céramique', br: 120, panier: 'libre', honorairesIndicatifs: 650 },
  HBLD073: { libelle: 'Couronne zircone molaire', br: 120, panier: 'rac0', plafond: 453.2 },
  HBLD099: { libelle: 'Bridge zircone 3 éléments', br: 279.5, panier: 'rac0', plafond: 1359.6 },
  HBLD090: { libelle: 'Inlay-core', br: 70, panier: 'rac0', plafond: 150 },
  HBLD486: { libelle: 'Couronne transitoire', br: 10, panier: 'rac0', plafond: 61.8 },
  HBLD490: { libelle: 'Couronne transitoire', br: 10, panier: 'rac0', plafond: 61.8 },
  HBMD460: { libelle: 'Inlay/onlay céramique', br: 100, panier: 'libre', honorairesIndicatifs: 550 },
  HBMD351: { libelle: 'Inlay/onlay composite', br: 100, panier: 'modere', plafond: 360.5 },
  HBFD008: { libelle: 'Pulpectomie molaire', br: 104, panier: 'rac0', honorairesIndicatifs: 104 },
  HBFD021: { libelle: 'Pulpectomie prémolaire', br: 63.44, panier: 'rac0', honorairesIndicatifs: 63.44 },
  HBFD024: { libelle: 'Mise en forme et obturation', br: 114.4, panier: 'rac0', honorairesIndicatifs: 114.4 },
  HBJD001: { libelle: 'Détartrage/polissage', br: 28.92, panier: 'rac0', honorairesIndicatifs: 28.92 },
  HBMD038: { libelle: 'Obturation MOD', br: 68.12, panier: 'rac0', honorairesIndicatifs: 68.12 },
  HBMD047: { libelle: 'Obturation MOVD', br: 98.38, panier: 'rac0', honorairesIndicatifs: 98.38 },
  HBMD058: { libelle: 'Obturation occlusale', br: 30.47, panier: 'rac0', honorairesIndicatifs: 30.47 },
  HBGD022: { libelle: 'Avulsion avec alvéolectomie', br: 43, panier: 'rac0', honorairesIndicatifs: 43 },
  HBGD319: { libelle: 'Avulsion dents permanentes', br: 75, panier: 'rac0', honorairesIndicatifs: 75 },
  HBGB006: { libelle: 'Surfaçage radiculaire (paro)', br: 0, panier: 'hn', honorairesIndicatifs: 200 },
  LBLD010: { libelle: 'Pose implant', br: 0, panier: 'hn', honorairesIndicatifs: 1300 },
  HBLD418: { libelle: 'Couronne implantoportée', br: 107.5, panier: 'libre', honorairesIndicatifs: 650 },
  HBMD048: { libelle: 'Facette', br: 0, panier: 'hn', honorairesIndicatifs: 650 },
  HBLD018: { libelle: 'Plan de libération occlusale', br: 172.8, panier: 'rac0', honorairesIndicatifs: 172.8 },
  LAQK027: { libelle: 'Cone beam', br: 0, panier: 'hn', honorairesIndicatifs: 69 },
}

// Calcule le remboursement Sécurité Sociale et le RAC théorique pour un acte.
// pourcentageMutuelle = % BR pris en charge par la mutuelle (ex: 300 pour 300% BR).
// forfaitMutuelle = montant fixe si acte HN/NR.
export function calculerRemboursement({ code, honoraires, pourcentageMutuelle, forfaitMutuelle }) {
  const entry = CCAM[code]
  if (!entry) return { secu: 0, mutuelle: 0, rac: honoraires || 0 }
  const br = entry.br || 0
  const isHN = entry.panier === 'hn' || br === 0
  const secu = isHN ? 0 : 0.6 * br
  let mutuelle = 0
  if (isHN) {
    mutuelle = forfaitMutuelle || 0
  } else if (pourcentageMutuelle) {
    const theorique = (pourcentageMutuelle / 100) * br
    const plafond = (honoraires || 0) - secu
    mutuelle = Math.max(0, Math.min(theorique, plafond))
  }
  const rac = Math.max(0, (honoraires || 0) - secu - mutuelle)
  return {
    secu: round2(secu),
    mutuelle: round2(mutuelle),
    rac: round2(rac),
  }
}

function round2(n) {
  return Math.round(n * 100) / 100
}

export function dureeActeMinutes(code) {
  const e = CCAM[code]
  if (!e) return 15
  if (/Détartrage/i.test(e.libelle)) return 15
  if (/Couronne céramo|Couronne implantoportée|Facette/i.test(e.libelle)) return 30
  if (/Couronne zircone molaire|Bridge/i.test(e.libelle)) return 45
  if (/Pulpectomie molaire|Mise en forme/i.test(e.libelle)) return 60
  if (/Pulpectomie prémolaire/i.test(e.libelle)) return 30
  if (/Inlay\/onlay/i.test(e.libelle)) return 30
  if (/Avulsion/i.test(e.libelle)) return 15
  return 15
}
