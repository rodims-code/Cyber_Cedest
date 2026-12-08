/**
 * Schéma métier — Générateur de jetons de charge.
 *
 * Règles :
 * - Les montants sont des entiers ; la devise est toujours explicite.
 * - Les dates sont stockées en UTC (timestamptz) et affichées en Africa/Kinshasa.
 * - Un lot fige (snapshot) les valeurs du client au moment de la génération
 *   pour qu'une réimpression reste identique, même si la fiche client change.
 */
import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "../../../app/db/schema/auth";

export const jetonClients = pgTable(
  "jeton_clients",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    nom: text("nom").notNull(),
    sousTitre: text("sous_titre")
      .notNull()
      .default("CHARGE TELEPHONE & POWER"),
    telephone: text("telephone"),
    tarifCourant: integer("tarif_courant").notNull().default(500),
    tarifGroupe: integer("tarif_groupe").notNull().default(1000),
    deviseTarif: text("devise_tarif").notNull().default("CDF"),
    // Montant de la charge téléphonique (ex. 500 fc). Optionnel.
    montantCharge: integer("montant_charge"),
    deviseCharge: text("devise_charge").notNull().default("CDF"),
    penalitePerte: integer("penalite_perte").notNull().default(5),
    devisePenalite: text("devise_penalite").notNull().default("USD"),
    gradientDefaut: text("gradient_defaut").notNull().default("ambre"),
    actif: boolean("actif").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Recherche fréquente par nom de client.
    index("jeton_clients_nom_idx").on(table.nom),
  ]
);

export const jetonLots = pgTable(
  "jeton_lots",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    clientId: integer("client_id")
      .notNull()
      .references(() => jetonClients.id, { onDelete: "restrict" }),
    // Snapshot des valeurs du client au moment de la génération.
    clientNom: text("client_nom").notNull(),
    clientSousTitre: text("client_sous_titre").notNull(),
    clientTelephone: text("client_telephone"),
    tarifCourant: integer("tarif_courant").notNull(),
    tarifGroupe: integer("tarif_groupe").notNull(),
    deviseTarif: text("devise_tarif").notNull(),
    // Snapshot du montant de la charge.
    montantCharge: integer("montant_charge"),
    deviseCharge: text("devise_charge").notNull(),
    penalitePerte: integer("penalite_perte").notNull(),
    devisePenalite: text("devise_penalite").notNull(),
    numeroDebut: integer("numero_debut").notNull(),
    quantite: integer("quantite").notNull(),
    gradient: text("gradient").notNull(), // id d'un dégradé ou "alterne:id1,id2,..."
    creePar: text("cree_par")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("jeton_lots_client_idx").on(table.clientId),
    index("jeton_lots_created_idx").on(table.createdAt),
  ]
);

export type JetonClient = typeof jetonClients.$inferSelect;
export type NewJetonClient = typeof jetonClients.$inferInsert;
export type JetonLot = typeof jetonLots.$inferSelect;
export type NewJetonLot = typeof jetonLots.$inferInsert;

/** Un lot avec le nom de son client, pour l'historique. */
export type JetonLotWithClient = JetonLot & {
  clientNom: string;
};
