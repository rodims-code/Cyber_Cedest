/**
 * Requêtes de lecture/écriture pour le générateur de jetons.
 * Aucune vérification de rôle ici : elle est faite côté Server Action et page.
 */
import { desc, eq } from "drizzle-orm";

import { db } from "@/app/db";
import {
  jetonClients,
  jetonLots,
  type JetonClient,
  type JetonLot,
  type JetonLotWithClient,
  type NewJetonClient,
} from "@/app/db/schema";

/** Tous les clients de jetons (actifs par défaut). */
export async function getJetonClients({
  actif = true,
}: { actif?: boolean } = {}): Promise<JetonClient[]> {
  return db
    .select()
    .from(jetonClients)
    .where(actif ? eq(jetonClients.actif, true) : undefined)
    .orderBy(jetonClients.nom);
}

/** Un client par son id. */
export async function getJetonClientById(
  id: number
): Promise<JetonClient | undefined> {
  const rows = await db
    .select()
    .from(jetonClients)
    .where(eq(jetonClients.id, id))
    .limit(1);
  return rows[0];
}

/** Crée un client de jetons. */
export async function createJetonClient(
  input: NewJetonClient
): Promise<JetonClient> {
  const rows = await db.insert(jetonClients).values(input).returning();
  return rows[0];
}

/** Met à jour un client de jetons. */
export async function updateJetonClient(
  id: number,
  input: Partial<
    Omit<NewJetonClient, "id"> & { updatedAt: Date }
  >
): Promise<JetonClient | undefined> {
  const rows = await db
    .update(jetonClients)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(jetonClients.id, id))
    .returning();
  return rows[0];
}

/** Désactive un client (soft delete). */
export async function desactiverJetonClient(id: number): Promise<void> {
  await db
    .update(jetonClients)
    .set({ actif: false, updatedAt: new Date() })
    .where(eq(jetonClients.id, id));
}

/** Tous les lots, optionnellement filtrés par client, les plus récents d'abord. */
export async function getJetonLots({
  clientId,
}: { clientId?: number } = {}): Promise<JetonLotWithClient[]> {
  const rows = await db
    .select({
      id: jetonLots.id,
      clientId: jetonLots.clientId,
      clientNom: jetonLots.clientNom,
      clientSousTitre: jetonLots.clientSousTitre,
      clientTelephone: jetonLots.clientTelephone,
      tarifCourant: jetonLots.tarifCourant,
      tarifGroupe: jetonLots.tarifGroupe,
      deviseTarif: jetonLots.deviseTarif,
      montantCharge: jetonLots.montantCharge,
      deviseCharge: jetonLots.deviseCharge,
      penalitePerte: jetonLots.penalitePerte,
      devisePenalite: jetonLots.devisePenalite,
      numeroDebut: jetonLots.numeroDebut,
      quantite: jetonLots.quantite,
      gradient: jetonLots.gradient,
      creePar: jetonLots.creePar,
      createdAt: jetonLots.createdAt,
    })
    .from(jetonLots)
    .where(
      clientId !== undefined ? eq(jetonLots.clientId, clientId) : undefined
    )
    .orderBy(desc(jetonLots.createdAt), desc(jetonLots.id));

  return rows.map((row) => ({ ...row, clientNom: row.clientNom }));
}

/** Un lot par son id. */
export async function getJetonLotById(id: number): Promise<JetonLot | undefined> {
  const rows = await db
    .select()
    .from(jetonLots)
    .where(eq(jetonLots.id, id))
    .limit(1);
  return rows[0];
}

/**
 * Lots d'un client qui chevauchent la plage [debut, fin].
 * `excludeLotId` permet d'ignorer un lot (modification en place).
 */
export async function getLotsEnConflit({
  clientId,
  debut,
  fin,
  excludeLotId,
}: {
  clientId: number;
  debut: number;
  fin: number;
  excludeLotId?: number;
}): Promise<JetonLot[]> {
  const lotsDuClient = await db
    .select()
    .from(jetonLots)
    .where(eq(jetonLots.clientId, clientId));

  const enConflit = lotsDuClient.filter((lot) => {
    if (excludeLotId !== undefined && lot.id === excludeLotId) return false;
    const lotFin = lot.numeroDebut + lot.quantite - 1;
    return debut <= lotFin && fin >= lot.numeroDebut;
  });
  return enConflit;
}

/** Vérifie qu'un client existe et est actif. */
export async function clientExisteEtActif(id: number): Promise<boolean> {
  const client = await getJetonClientById(id);
  return Boolean(client && client.actif);
}
