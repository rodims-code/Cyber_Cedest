/**
 * Schéma métier — Pointage.
 *
 * - `arrivee` / `depart` sont des timestamps UTC (heure serveur).
 * - `date` conserve le jour historique; `jour` est sa valeur métier indexée.
 * - `statut` suit le cycle en cours, terminé ou à vérifier.
 * - Un pointage fermé n'alimente les heures qu'après validation du gérant.
 * - `doublon` conserve les lignes historiques tout en les excluant des totaux.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { sites } from "./sites";

export const pointageStatutEnum = pgEnum("pointage_statut", [
  "en_cours",
  "termine",
  "a_verifier",
]);

export const pointages = pgTable(
  "pointages",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    siteId: text("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "restrict" }),
    date: date("date", { mode: "string" }).notNull(),
    jour: date("jour", { mode: "string" }).notNull(),
    arrivee: timestamp("arrivee", { withTimezone: true }).notNull(),
    depart: timestamp("depart", { withTimezone: true }),
    statut: pointageStatutEnum("statut").notNull().default("en_cours"),
    departAuto: boolean("depart_auto").notNull().default(false),
    aVerifier: boolean("a_verifier").notNull().default(false),
    doublon: boolean("doublon").notNull().default(false),
    autoVu: boolean("auto_vu").notNull().default(false),

    // Motif, auteur et date de correction ou de validation.
    corrigePar: text("corrige_par").references(() => user.id, {
      onDelete: "set null",
    }),
    corrigeLe: timestamp("corrige_le", { withTimezone: true }),
    motifCorrection: text("motif_correction"),
    validePar: text("valide_par").references(() => user.id, {
      onDelete: "set null",
    }),
    valideLe: timestamp("valide_le", { withTimezone: true }),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("pointages_user_open_unique")
      .on(table.userId)
      .where(sql`${table.depart} IS NULL`),
    index("pointages_date_site_idx").on(table.date, table.siteId),
    index("pointages_user_date_idx").on(table.userId, table.date),
    index("pointages_statut_jour_idx").on(table.statut, table.jour),
    index("pointages_a_verifier_jour_idx").on(table.aVerifier, table.jour),
    uniqueIndex("pointages_user_jour_unique")
      .on(table.userId, table.jour)
      .where(sql`${table.doublon} = false`),
    check(
      "pointages_depart_apres_arrivee",
      sql`${table.depart} IS NULL OR ${table.depart} >= ${table.arrivee}`
    ),
  ]
);

export type Pointage = typeof pointages.$inferSelect;
export type NewPointage = typeof pointages.$inferInsert;
