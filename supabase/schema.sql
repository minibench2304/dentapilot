-- DentaPilot - Schéma Supabase
-- Exécute ce script dans l'éditeur SQL Supabase pour créer toutes les tables.

create extension if not exists "pgcrypto";

-- ============ PATIENTS ============
create table if not exists patients (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  prenom text not null,
  date_naissance date,
  telephone text,
  email text,
  mutuelle text,
  mutuelle_option text,
  a_surcomplementaire boolean default false,
  categorie text check (categorie in ('A','B','C','D','E')) default 'A',
  notes text,
  created_at timestamptz default now()
);

create index if not exists patients_nom_idx on patients (nom, prenom);
create index if not exists patients_categorie_idx on patients (categorie);

-- ============ RENDEZ-VOUS ============
create table if not exists rendez_vous (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references patients(id) on delete cascade,
  date_rdv date not null,
  heure_debut time not null,
  heure_fin time not null,
  type_acte text,
  statut text check (statut in ('planifié','confirmé','annulé','honoré')) default 'planifié',
  notes text,
  created_at timestamptz default now()
);

create index if not exists rdv_date_idx on rendez_vous (date_rdv);
create index if not exists rdv_patient_idx on rendez_vous (patient_id);

-- ============ DEVIS ============
create table if not exists devis (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references patients(id) on delete cascade,
  date_devis date not null default current_date,
  actes_json jsonb not null default '[]'::jsonb,
  montant_total numeric(10,2) default 0,
  montant_secu numeric(10,2) default 0,
  montant_mutuelle numeric(10,2) default 0,
  reste_a_charge numeric(10,2) default 0,
  categorie_suggeree text check (categorie_suggeree in ('A','B','C','D','E')),
  statut text check (statut in ('en_attente','accepté','refusé')) default 'en_attente',
  pdf_url text,
  created_at timestamptz default now()
);

create index if not exists devis_patient_idx on devis (patient_id);
create index if not exists devis_statut_idx on devis (statut);

-- ============ RÈGLEMENTS ============
create table if not exists reglements (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references patients(id) on delete cascade,
  rendez_vous_id uuid references rendez_vous(id) on delete set null,
  montant numeric(10,2) not null,
  type text check (type in ('CB','chèque','espèces','tiers_payant_secu','tiers_payant_mutuelle')) not null,
  statut_cheque text check (statut_cheque in ('en_attente','a_deposer','depose','encaisse')),
  date_echeance_depot date,
  created_at timestamptz default now()
);

create index if not exists reglements_patient_idx on reglements (patient_id);
create index if not exists reglements_depot_idx on reglements (date_echeance_depot);

-- ============ TÂCHES ============
create table if not exists taches (
  id uuid primary key default gen_random_uuid(),
  titre text not null,
  description text,
  type text check (type in ('cheque_a_deposer','patient_a_replacer','devis_en_attente','autre')) default 'autre',
  priorite int default 1,
  date_echeance date,
  fait boolean default false,
  patient_id uuid references patients(id) on delete set null,
  created_at timestamptz default now()
);

create index if not exists taches_fait_idx on taches (fait);
create index if not exists taches_echeance_idx on taches (date_echeance);

-- ============ RLS ============
-- Activer le RLS sur toutes les tables. Pour MVP avec compte anon, on ouvre l'accès.
alter table patients enable row level security;
alter table rendez_vous enable row level security;
alter table devis enable row level security;
alter table reglements enable row level security;
alter table taches enable row level security;

do $$ begin
  create policy "anon_all_patients" on patients for all using (true) with check (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "anon_all_rdv" on rendez_vous for all using (true) with check (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "anon_all_devis" on devis for all using (true) with check (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "anon_all_reglements" on reglements for all using (true) with check (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "anon_all_taches" on taches for all using (true) with check (true);
exception when duplicate_object then null; end $$;
