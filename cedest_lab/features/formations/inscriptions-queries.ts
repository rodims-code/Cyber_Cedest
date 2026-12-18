/**
 * Requêtes inscriptions et paiements formations (Phase 1B).
 */
import {
  and,
  desc,
  eq,
  gte,
  ilike,
  or,
  sql,
  count,
} from "drizzle-orm";

import { db } from "@/app/db";
import {
  inscriptionsFormation,
  paiementsFormation,
  compteursRecu,
  rateEvents,
  formations,
  eleves,
  user,
  sites,
} from "@/app/db/schema";
import type { Role } from "@/lib/permissions";
import { getKinshasaDateIso } from "@/lib/time";

export type InscriptionRow = typeof inscriptionsFormation.$inferSelect & {
  formationTitre?: string;
  formationMode?: string;
};

/**
 * Compte les inscriptions récentes par ip_hash (anti-spam).
 * `minutes` fenêtre glissante.
 */
export async function compterInscriptionsRecentes(
  ipHash: string,
  minutes: number
): Promise<number> {
  const depuis = new Date(Date.now() - minutes * 60_000);
  const [row] = await db
    .select({ value: count() })
    .from(inscriptionsFormation)
    .where(
      and(
        eq(inscriptionsFormation.ipHash, ipHash),
        gte(inscriptionsFormation.createdAt, depuis)
      )
    );
  return row?.value ?? 0;
}

/**
 * Crée une inscription (Server Action appelle ceci).
 * Marque expirées les anciennes en_attente du téléphone sur cette formation,
 * puis vérifie l'unicité active et insère.
 */
export async function creerInscriptionEnBase(input: {
  formationId: number;
  nom: string;
  telephone: string;
  modeChoisi: "presentiel" | "en_ligne";
  code: string;
  ipHash: string;
}) {
  const { formationId, telephone, modeChoisi, code, ipHash, nom } = input;

  // Marquer expirées les inscriptions en_attente de ce téléphone pour cette formation
  await db
    .update(inscriptionsFormation)
    .set({ statut: "expiree" })
    .where(
      and(
        eq(inscriptionsFormation.formationId, formationId),
        eq(inscriptionsFormation.telephone, telephone),
        eq(inscriptionsFormation.statut, "en_attente")
      )
    );

  // Vérifier si une inscription active existe déjà (en_attente valide ou payee)
  const [existante] = await db
    .select({
      id: inscriptionsFormation.id,
      code: inscriptionsFormation.code,
      statut: inscriptionsFormation.statut,
    })
    .from(inscriptionsFormation)
    .where(
      and(
        eq(inscriptionsFormation.formationId, formationId),
        eq(inscriptionsFormation.telephone, telephone),
        or(
          eq(inscriptionsFormation.statut, "en_attente"),
          eq(inscriptionsFormation.statut, "payee")
        )
      )
    )
    .limit(1);

  if (existante) {
    return { existante: true, code: existante.code, statut: existante.statut };
  }

  const expireAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const [inscription] = await db
    .insert(inscriptionsFormation)
    .values({
      code,
      formationId,
      nom,
      telephone,
      modeChoisi,
      statut: "en_attente",
      expireAt,
      ipHash,
    })
    .returning();

  return { existante: false, inscription };
}

/**
 * Recherche d'inscription par code (encaissement).
 */
export async function getInscriptionParCode(code: string) {
  const [row] = await db
    .select({
      id: inscriptionsFormation.id,
      code: inscriptionsFormation.code,
      formationId: inscriptionsFormation.formationId,
      nom: inscriptionsFormation.nom,
      telephone: inscriptionsFormation.telephone,
      modeChoisi: inscriptionsFormation.modeChoisi,
      statut: inscriptionsFormation.statut,
      expireAt: inscriptionsFormation.expireAt,
      titre: formations.titre,
      prixCents: formations.prixCents,
      publiee: formations.publiee,
    })
    .from(inscriptionsFormation)
    .leftJoin(formations, eq(inscriptionsFormation.formationId, formations.id))
    .where(eq(inscriptionsFormation.code, code))
    .limit(1);
  return row ?? null;
}

/**
 * Recherche d'inscriptions par nom ou téléphone (liste de résultats).
 */
export async function rechercherInscriptions(
  terme: string,
  limit: number = 10
): Promise<
  Array<{
    id: number;
    code: string;
    formationId: number;
    nom: string;
    telephone: string;
    modeChoisi: string;
    statut: string;
    expireAt: Date;
    titre: string | null;
    prixCents: number | null;
    publiee: boolean | null;
    createdAt: Date;
    userId: string | null;
    ipHash: string;
  }>
> {
  const like = `%${terme}%`;
  const rows = await db
    .select({
      id: inscriptionsFormation.id,
      code: inscriptionsFormation.code,
      formationId: inscriptionsFormation.formationId,
      nom: inscriptionsFormation.nom,
      telephone: inscriptionsFormation.telephone,
      modeChoisi: inscriptionsFormation.modeChoisi,
      statut: inscriptionsFormation.statut,
      expireAt: inscriptionsFormation.expireAt,
      titre: formations.titre,
      prixCents: formations.prixCents,
      publiee: formations.publiee,
      createdAt: inscriptionsFormation.createdAt,
      userId: inscriptionsFormation.userId,
      ipHash: inscriptionsFormation.ipHash,
    })
    .from(inscriptionsFormation)
    .leftJoin(formations, eq(inscriptionsFormation.formationId, formations.id))
    .where(
      or(
        ilike(inscriptionsFormation.nom, like),
        ilike(inscriptionsFormation.telephone, like)
      )
    )
    .orderBy(desc(inscriptionsFormation.createdAt))
    .limit(limit);
  return rows;
}

/**
 * Enregistre un événement de limitation de taux (recherche ratée agent ou activation).
 */
export async function enregistrerRateEvent(kind: string, cle: string) {
  await db.insert(rateEvents).values({ kind, cle });
}

/**
 * Compte les événements de limitation de taux récents.
 */
export async function compterRateEvents(
  kind: string,
  cle: string,
  minutes: number
): Promise<number> {
  const depuis = new Date(Date.now() - minutes * 60_000);
  const [row] = await db
    .select({ value: count() })
    .from(rateEvents)
    .where(
      and(
        eq(rateEvents.kind, kind),
        eq(rateEvents.cle, cle),
        gte(rateEvents.createdAt, depuis)
      )
    );
  return row?.value ?? 0;
}

/**
 * Incrémente atomiquement le compteur de reçu pour l'année et retourne le numéro séquentiel.
 */
export async function incrementerCompteurRecu(annee: number): Promise<number> {
  const [row] = await db
    .insert(compteursRecu)
    .values({ annee, dernier: 1 })
    .onConflictDoUpdate({
      target: compteursRecu.annee,
      set: { dernier: sql`${compteursRecu.dernier} + 1` },
    })
    .returning({ dernier: compteursRecu.dernier });
  return row.dernier;
}

/**
 * Récupère un paiement par son inscription.
 */
export async function getPaiementParInscription(inscriptionId: number) {
  const [row] = await db
    .select()
    .from(paiementsFormation)
    .where(eq(paiementsFormation.inscriptionId, inscriptionId))
    .limit(1);
  return row ?? null;
}

/**
 * Récupère les inscriptions payées d'un élève (par téléphone).
 */
export async function getInscriptionsEleve(telephone: string) {
  return await db
    .select({
      id: inscriptionsFormation.id,
      code: inscriptionsFormation.code,
      formationId: inscriptionsFormation.formationId,
      statut: inscriptionsFormation.statut,
      createdAt: inscriptionsFormation.createdAt,
      titre: formations.titre,
      mode: inscriptionsFormation.modeChoisi,
      prixCents: formations.prixCents,
      devise: formations.devise,
    })
    .from(inscriptionsFormation)
    .innerJoin(formations, eq(inscriptionsFormation.formationId, formations.id))
    .where(eq(inscriptionsFormation.telephone, telephone))
    .orderBy(desc(inscriptionsFormation.createdAt));
}

/**
 * Récupère les paiements d'un élève (par téléphone).
 */
export async function getPaiementsEleve(telephone: string) {
  return await db
    .select({
      id: paiementsFormation.id,
      recuNumero: paiementsFormation.recuNumero,
      montantCents: paiementsFormation.montantCents,
      devise: paiementsFormation.devise,
      moyen: paiementsFormation.moyen,
      statut: paiementsFormation.statut,
      createdAt: paiementsFormation.createdAt,
      titre: formations.titre,
    })
    .from(paiementsFormation)
    .innerJoin(inscriptionsFormation, eq(paiementsFormation.inscriptionId, inscriptionsFormation.id))
    .innerJoin(formations, eq(inscriptionsFormation.formationId, formations.id))
    .where(eq(inscriptionsFormation.telephone, telephone))
    .orderBy(desc(paiementsFormation.createdAt));
}

/**
 * Récupère un paiement par son numéro de reçu (avec vérification de l'élève).
 */
export async function getPaiementParRecu(
  recuNumero: string,
  telephone: string
) {
  const [row] = await db
    .select({
      id: paiementsFormation.id,
      recuNumero: paiementsFormation.recuNumero,
      montantCents: paiementsFormation.montantCents,
      devise: paiementsFormation.devise,
      moyen: paiementsFormation.moyen,
      statut: paiementsFormation.statut,
      createdAt: paiementsFormation.createdAt,
      titre: formations.titre,
      nom: inscriptionsFormation.nom,
    })
    .from(paiementsFormation)
    .innerJoin(inscriptionsFormation, eq(paiementsFormation.inscriptionId, inscriptionsFormation.id))
    .innerJoin(formations, eq(inscriptionsFormation.formationId, formations.id))
    .where(
      and(
        eq(paiementsFormation.recuNumero, recuNumero),
        eq(inscriptionsFormation.telephone, telephone)
      )
    )
    .limit(1);
  return row ?? null;
}

/**
 * Liste des paiements confirmés aujourd'hui par un agent (site).
 */
export async function getPaiementsDuJourParAgent(
  userId: string,
  dateIso: string
) {
  const debut = new Date(`${dateIso}T00:00:00Z`);
  const fin = new Date(`${dateIso}T23:59:59Z`);
  return await db
    .select({
      id: paiementsFormation.id,
      montantCents: paiementsFormation.montantCents,
      devise: paiementsFormation.devise,
      moyen: paiementsFormation.moyen,
      referenceMobile: paiementsFormation.referenceMobile,
      recuNumero: paiementsFormation.recuNumero,
      statut: paiementsFormation.statut,
      createdAt: paiementsFormation.createdAt,
      nom: inscriptionsFormation.nom,
      titre: formations.titre,
    })
    .from(paiementsFormation)
    .innerJoin(
      inscriptionsFormation,
      eq(paiementsFormation.inscriptionId, inscriptionsFormation.id)
    )
    .innerJoin(formations, eq(inscriptionsFormation.formationId, formations.id))
    .where(
      and(
        eq(paiementsFormation.confirmePar, userId),
        gte(paiementsFormation.createdAt, debut),
        sql`${paiementsFormation.createdAt} <= ${fin}`
      )
    )
    .orderBy(desc(paiementsFormation.createdAt));
}

export function inscriptionEstExpirée(
  statut: string,
  expireAt: Date | string | null
): boolean {
  if (statut === "expiree" || statut === "annulee" || statut === "payee") {
    return statut !== "payee"; // payee n'est pas expirée
  }
  if (!expireAt) return true;
  return new Date(expireAt).getTime() <= Date.now();
}

export function formationEleveExiste(
  telephone: string
): Promise<{ id: string; telephone: string; activeAt: Date | null } | null> {
  return db
    .select({ id: eleves.userId, telephone: eleves.telephone, activeAt: eleves.activeAt })
    .from(eleves)
    .where(eq(eleves.telephone, telephone))
    .limit(1)
    .then((rows) => rows[0] ?? null);
}

/**
 * Liste des paiements pour le gérant (filtres par date, agent, site, statut).
 */
export async function listerPaiementsGerant({
  dateDebut,
  dateFin,
  agentId,
  siteId,
  statut,
}: {
  dateDebut?: string;
  dateFin?: string;
  agentId?: string;
  siteId?: string;
  statut?: string;
}): Promise<Array<{
  id: number;
  recuNumero: string;
  montantCents: number;
  devise: string;
  moyen: string;
  statut: string;
  createdAt: Date;
  confirmePar: string;
  confirmeParNom: string;
  siteId: string;
  siteNom: string;
  inscriptionNom: string;
  formationTitre: string;
  caisseId: number | null;
}>> {
  const conditions: any[] = [];
  if (statut) {
    conditions.push(eq(paiementsFormation.statut, statut as any));
  }

  if (dateDebut) {
    conditions.push(gte(paiementsFormation.createdAt, new Date(dateDebut)));
  }
  if (dateFin) {
    conditions.push(sql`${paiementsFormation.createdAt} <= ${new Date(dateFin)}`);
  }
  if (agentId) {
    conditions.push(eq(paiementsFormation.confirmePar, agentId));
  }
  if (siteId) {
    conditions.push(eq(paiementsFormation.siteId, siteId));
  }

  return await db
    .select({
      id: paiementsFormation.id,
      recuNumero: paiementsFormation.recuNumero,
      montantCents: paiementsFormation.montantCents,
      devise: paiementsFormation.devise,
      moyen: paiementsFormation.moyen,
      statut: paiementsFormation.statut,
      createdAt: paiementsFormation.createdAt,
      confirmePar: paiementsFormation.confirmePar,
      confirmeParNom: user.name,
      siteId: paiementsFormation.siteId,
      siteNom: sites.nom,
      inscriptionNom: inscriptionsFormation.nom,
      formationTitre: formations.titre,
      caisseId: paiementsFormation.caisseId,
    })
    .from(paiementsFormation)
    .innerJoin(inscriptionsFormation, eq(paiementsFormation.inscriptionId, inscriptionsFormation.id))
    .innerJoin(formations, eq(inscriptionsFormation.formationId, formations.id))
    .innerJoin(user, eq(paiementsFormation.confirmePar, user.id))
    .innerJoin(sites, eq(paiementsFormation.siteId, sites.id))
    .where(and(...conditions))
    .orderBy(desc(paiementsFormation.createdAt));
}
