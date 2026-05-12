# DentaPilot

Application web pour cabinet dentaire omnipraticien solo (lundi/jeudi, 12-15 patients/jour).
Stack: **React + Vite + Tailwind CSS + Supabase + Claude API**.

## Démarrage

```bash
npm install
npm run dev
```

Les variables d'environnement sont déjà dans `.env`:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_ANTHROPIC_API_KEY`

## Base de données Supabase

Avant la première utilisation, exécute le contenu de `supabase/schema.sql` dans l'éditeur SQL Supabase.
Cela crée les 5 tables: `patients`, `rendez_vous`, `devis`, `reglements`, `taches`.

## Comptes

À l'écran de connexion, choisis ton profil:

- **Dentiste** — accès total (incluant Devis et marges)
- **Assistante** — accès limité (Agenda, Patients, Règlements, Tâches)

Le rôle est persisté dans `localStorage` (`dentapilot.role`).

## Pages

1. **Tableau de bord (`/`)** — Tâches du jour, chèques à déposer, quotas A/B/C/D/E avec jauges, alertes de déséquilibre.
2. **Agenda (`/agenda`)** — Vue lundi/jeudi 10h-18h30, créneaux colorés par catégorie, import capture Doctolib (Claude vision), ajout manuel.
3. **Patients (`/patients`)** — Liste avec recherche/filtres, fiche patient avec catégorie modifiable.
4. **Devis (`/devis`)** — Upload PDF Logos (extraction CCAM par Claude), calcul mutuelle estimé OU import retour mutuelle PDF (montants définitifs), catégorie suggérée selon taux horaire.
5. **Règlements (`/reglements`)** — Saisie + suivi chèques (statut, échéance de dépôt), KPI CA encaissé / à déposer / en attente.

## Catégories A/B/C/D/E

| Cat | Taux horaire   | Couleur   |
|-----|----------------|-----------|
| A   | >400€/h        | `#16a34a` |
| B   | 250-400€/h     | `#65a30d` |
| C   | 150-250€/h     | `#ca8a04` |
| D   | 80-150€/h      | `#ea580c` |
| E   | <80€/h         | `#dc2626` |

Catégorie par défaut: A (nouveau patient sans devis).

## Build

```bash
npm run build
npm run preview
```
