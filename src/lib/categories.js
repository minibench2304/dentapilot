export const CATEGORIES = {
  A: {
    label: 'A',
    color: '#16a34a',
    description: 'Très rentable — >400€/h, couronnes antérieures',
    tauxMin: 400,
    tauxMax: Infinity,
  },
  B: {
    label: 'B',
    color: '#65a30d',
    description: '250-400€/h — couronnes postérieures sans endo, onlays',
    tauxMin: 250,
    tauxMax: 400,
  },
  C: {
    label: 'C',
    color: '#ca8a04',
    description: '150-250€/h — molaires RAC0 avec endo, onlays multiples',
    tauxMin: 150,
    tauxMax: 250,
  },
  D: {
    label: 'D',
    color: '#ea580c',
    description: '80-150€/h — cas longs peu rentables',
    tauxMin: 80,
    tauxMax: 150,
  },
  E: {
    label: 'E',
    color: '#dc2626',
    description: '<80€/h — caries, détartrage, contrôles, extractions',
    tauxMin: 0,
    tauxMax: 80,
  },
}

export const CATEGORY_ORDER = ['A', 'B', 'C', 'D', 'E']

// Quotas conseillés par jour (12-15 patients/j)
export const DAILY_QUOTAS = { A: 2, B: 3, C: 4, D: 3, E: 3 }

export function categoryFromTauxHoraire(tauxHoraire) {
  if (tauxHoraire >= 400) return 'A'
  if (tauxHoraire >= 250) return 'B'
  if (tauxHoraire >= 150) return 'C'
  if (tauxHoraire >= 80) return 'D'
  return 'E'
}

export function badgeClassesFor(cat) {
  return {
    backgroundColor: (CATEGORIES[cat] || CATEGORIES.E).color,
    color: '#fff',
  }
}
