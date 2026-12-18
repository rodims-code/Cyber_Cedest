/**
 * Schéma métier — Formations, inscriptions et paiements (Phase 1).
 *
 * Règles :
 * - Les montants sont des entiers (centimes USD), devise toujours explicite.
 * - Les timestamps sont stockés en UTC (timestamptz), affichés en Africa/Kinshasa.
 * - Pas de suppression physique : annulation uniquement (statut `annule` + motif).
 * - Une inscription active par personne et par formation (index partiel).
 * - Numéro de reçu séquentiel par année (`R-2026-0042`).
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { user } from "../../../app/db/schema/auth";
import { sites } from "../../../app/db/schema/sites";
import { caisse } from "../../../app/db/schema/caisse";

// ---------------------------------------------------------------------------
// Formations (catalogue)
// ---------------------------------------------------------------------------

export const formationModeEnum = pgEnum("formation_mode", [
  "presentiel",
  "en_ligne",
  "les_deux",
]);

export const formations = pgTable(
  "formations",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    slug: text("slug").notNull().unique(),
    titre: text("titre").notNull(),
    description: text("description").notNull(),
    categorie: text("categorie").notNull(),
    niveau: text("niveau").notNull(),
    prerequis: text("prerequis").notNull(),
    duree_label: text("duree_label").notNull(),
    mode: formationModeEnum("mode").notNull(),
    // Programme : liste de points (JSON stocké en texte).
    programme: text("programme").notNull(),
    certificat: boolean("certificat").notNull().default(false),
    // prix_cents nul = pas de prix fixé (« Tarif sur demande »).
    prixCents: integer("prix_cents"),
    devise: text("devise").notNull().default("USD"),
    publiee: boolean("publiee").notNull().default(true),
    ordre: integer("ordre").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("formations_slug_idx").on(table.slug)]
);

export type Formation = typeof formations.$inferSelect;
export type NewFormation = typeof formations.$inferInsert;

// ---------------------------------------------------------------------------
// Inscriptions
// ---------------------------------------------------------------------------

export const inscriptionStatutEnum = pgEnum("inscription_statut", [
  "en_attente",
  "payee",
  "expiree",
  "annulee",
]);

export const inscriptionsFormation = pgTable(
  "inscriptions_formation",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    code: text("code").notNull().unique(),
    formationId: integer("formation_id")
      .notNull()
      .references(() => formations.id, { onDelete: "restrict" }),
    nom: text("nom").notNull(),
    telephone: text("telephone").notNull(), // 243XXXXXXXXX
    modeChoisi: text("mode_choisi").notNull(), // presentiel | en_ligne
    statut: inscriptionStatutEnum("statut").notNull().default("en_attente"),
    expireAt: timestamp("expire_at", { withTimezone: true }).notNull(),
    userId: text("user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    ipHash: text("ip_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("inscriptions_formation_telephone_formation_idx").on(
      table.telephone,
      table.formationId
    ),
    // Une inscription active par personne et par formation.
    uniqueIndex("inscriptions_formation_active_unique")
      .on(table.telephone, table.formationId)
      .where(sql`${table.statut} IN ('en_attente', 'payee')`),
  ]
);

export type InscriptionFormation = typeof inscriptionsFormation.$inferSelect;
export type NewInscriptionFormation =
  typeof inscriptionsFormation.$inferInsert;

// ---------------------------------------------------------------------------
// Paiements et reçus
// ---------------------------------------------------------------------------

export const paiementMoyenEnum = pgEnum("paiement_moyen", [
  "especes",
  "mpesa",
  "airtel",
  "orange",
]);

export const paiementStatutEnum = pgEnum("paiement_statut", ["valide", "annule"]);

export const paiementsFormation = pgTable(
  "paiements_formation",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    inscriptionId: integer("inscription_id")
      .notNull()
      .unique()
      .references(() => inscriptionsFormation.id, { onDelete: "restrict" }),
    montantCents: integer("montant_cents").notNull(),
    devise: text("devise").notNull().default("USD"),
    moyen: paiementMoyenEnum("moyen").notNull(),
    referenceMobile: text("reference_mobile"), // obligatoire si moyen mobile
    recuAnnee: integer("recu_annee").notNull(),
    recuSeq: integer("recu_seq").notNull(),
    recuNumero: text("recu_numero").notNull().unique(), // R-2026-0042
    confirmePar: text("confirme_par")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    siteId: text("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "restrict" }),
    caisseId: integer("caisse_id").references(() => caisse.id, {
      onDelete: "set null",
    }),
    statut: paiementStatutEnum("statut").notNull().default("valide"),
    annulePar: text("annule_par").references(() => user.id, {
      onDelete: "set null",
    }),
    annuleAt: timestamp("annule_at", { withTimezone: true }),
    motifAnnulation: text("motif_annulation"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("paiements_formation_recu_unique").on(
      table.recuAnnee,
      table.recuSeq
    ),
  ]
);

export type PaiementFormation = typeof paiementsFormation.$inferSelect;
export type NewPaiementFormation = typeof paiementsFormation.$inferInsert;

// ---------------------------------------------------------------------------
// Compteurs de reçus (séquentiel par année)
// ---------------------------------------------------------------------------

export const compteursRecu = pgTable("compteurs_recu", {
  annee: integer("annee").primaryKey(),
  dernier: integer("dernier").notNull().default(0),
});

export type CompteurRecu = typeof compteursRecu.$inferSelect;

// ---------------------------------------------------------------------------
// Comptes étudiants
// ---------------------------------------------------------------------------

export const eleves = pgTable("eleves", {
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  telephone: text("telephone").notNull().unique(),
  nom: text("nom").notNull(),
  activeAt: timestamp("active_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Eleve = typeof eleves.$inferSelect;
export type NewEleve = typeof eleves.$inferInsert;

export const activationCodes = pgTable("activation_codes", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  codeHash: text("code_hash").notNull(), // HMAC-SHA256 (jamais le code en clair)
  expireAt: timestamp("expire_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  creePar: text("cree_par").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type ActivationCode = typeof activationCodes.$inferSelect;
export type NewActivationCode = typeof activationCodes.$inferInsert;

// ---------------------------------------------------------------------------
// Événements de limitation de taux (anti-spam)
// ---------------------------------------------------------------------------

export const rateEvents = pgTable("rate_events", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  kind: text("kind").notNull(), // "inscription" | "activation"
  cle: text("cle").notNull(), // ip_hash
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (table) => [
  index("rate_events_kind_cle_created_idx").on(
    table.kind,
    table.cle,
    table.createdAt
  ),
]);

export type RateEvent = typeof rateEvents.$inferSelect;
