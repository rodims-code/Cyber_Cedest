"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/app/db";
import { jetonLots } from "@/app/db/schema";
import { requireRole } from "@/lib/session";
import {
  genererLotSchema,
  jetonClientSchema,
  reimprimerSelectionSchema,
  dupliquerLotSchema,
  majGradientLotSchema,
} from "@/src/features/jetons/schemas";
import {
  getJetonClientById,
  getJetonLotById,
  getJetonLots,
  clientExisteEtActif,
  createJetonClient,
  updateJetonClient,
} from "@/src/features/jetons/queries";
import { formaterNumero, parserPlages } from "@/src/features/jetons/numbering";

export type JetonActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
  lotId?: number;
};

function revalidateJetons() {
  revalidatePath("/dashboard/outils/jetons");
}

/**
 * Crée ou met à jour une fiche client de jetons.
 * Quand `id` est présent, on modifie ; sinon on crée.
 */
export async function upsertJetonClientAction(
  input: unknown
): Promise<JetonActionState & { clientId?: number }> {
  await requireRole(["gerant", "operateur"]);

  const parsed = jetonClientSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Fiche client invalide.",
    };
  }

  const data = parsed.data;
  const { id, ...values } = data;

  try {
    if (id) {
      const clientId = Number(id);
      if (!(await clientExisteEtActif(clientId))) {
        return { ok: false, error: "Ce client n'existe pas ou est inactif." };
      }
      await updateJetonClient(clientId, values);
      return {
        ok: true,
        message: "Fiche client mise à jour.",
        clientId,
      };
    }

    const client = await createJetonClient(values as Parameters<
      typeof createJetonClient
    >[0]);
    return {
      ok: true,
      message: "Fiche client créée.",
      clientId: client.id,
    };
  } catch (err) {
    console.error("Erreur upsertJetonClientAction:", err);
    return {
      ok: false,
      error: "Impossible d'enregistrer la fiche client.",
    };
  }
}

/**
 * Génère un lot de jetons.
 * - Vérifie que la plage demandée ne chevauche aucun lot existant du client.
 * - Fige (snapshot) les valeurs du client dans le lot.
 * - Retourne l'id du lot créé.
 */
export async function genererLotAction(
  input: unknown
): Promise<JetonActionState> {
  const session = await requireRole(["gerant", "operateur"]);

  const parsed = genererLotSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Lot invalide.",
    };
  }

  const { clientId, client, quantite, numeroDebut, gradient } = parsed.data;

  // Résoudre le client et ses valeurs (snapshot).
  let clientResolve: {
    id: number;
    nom: string;
    sousTitre: string;
    telephone: string | null;
    tarifCourant: number;
    tarifGroupe: number;
    deviseTarif: string;
    montantCharge: number | null;
    deviseCharge: string;
    penalitePerte: number;
    devisePenalite: string;
    gradientDefaut: string;
  } | undefined;

  if (clientId) {
    const numericClientId = Number(clientId);
    if (!(await clientExisteEtActif(numericClientId))) {
      return { ok: false, error: "Ce client n'existe pas ou est inactif." };
    }
    const c = await getJetonClientById(numericClientId);
    if (!c) {
      return { ok: false, error: "Ce client n'existe pas ou est inactif." };
    }
    clientResolve = {
      id: c.id,
      nom: c.nom,
      sousTitre: c.sousTitre,
      telephone: c.telephone,
      tarifCourant: c.tarifCourant,
      tarifGroupe: c.tarifGroupe,
      deviseTarif: c.deviseTarif,
      montantCharge: c.montantCharge,
      deviseCharge: c.deviseCharge,
      penalitePerte: c.penalitePerte,
      devisePenalite: c.devisePenalite,
      gradientDefaut: c.gradientDefaut,
    };
  } else if (client) {
    const nouveau = await createJetonClient({
      nom: client.nom,
      sousTitre: client.sousTitre,
      telephone: client.telephone ?? null,
      tarifCourant: client.tarifCourant,
      tarifGroupe: client.tarifGroupe,
      deviseTarif: client.deviseTarif,
      montantCharge: client.montantCharge ?? null,
      deviseCharge: client.deviseCharge,
      penalitePerte: client.penalitePerte,
      devisePenalite: client.devisePenalite,
      gradientDefaut: client.gradientDefaut,
      actif: true,
    });
    clientResolve = {
      id: nouveau.id,
      nom: nouveau.nom,
      sousTitre: nouveau.sousTitre,
      telephone: nouveau.telephone,
      tarifCourant: nouveau.tarifCourant,
      tarifGroupe: nouveau.tarifGroupe,
      deviseTarif: nouveau.deviseTarif,
      montantCharge: nouveau.montantCharge,
      deviseCharge: nouveau.deviseCharge,
      penalitePerte: nouveau.penalitePerte,
      devisePenalite: nouveau.devisePenalite,
      gradientDefaut: nouveau.gradientDefaut,
    };
  } else {
    return { ok: false, error: "Choisissez un client ou créez-en un." };
  }

  // Dégradé du lot : celui choisi, ou le défaut du client si non précisé.
  const gradientLot = gradient || clientResolve.gradientDefaut;

  const debut = Math.max(1, Math.floor(numeroDebut));
  const fin = debut + quantite - 1;

  // Contrôle des numéros : refuser le chevauchement avec un lot existant.
  const lots = await getJetonLots({ clientId: clientResolve.id });
  const conflit = lots.find((lot) => {
    const lotFin = lot.numeroDebut + lot.quantite - 1;
    return debut <= lotFin && fin >= lot.numeroDebut;
  });
  if (conflit) {
    const cFin = conflit.numeroDebut + conflit.quantite - 1;
    return {
      ok: false,
      error: `Cette plage chevauche le lot existant n°${formaterNumero(
        conflit.numeroDebut
      )} à ${formaterNumero(cFin)}. Choisissez un autre numéro de départ.`,
    };
  }

  try {
    const [lot] = await db
      .insert(jetonLots)
      .values({
        clientId: clientResolve.id,
        clientNom: clientResolve.nom,
        clientSousTitre: clientResolve.sousTitre,
        clientTelephone: clientResolve.telephone,
        tarifCourant: clientResolve.tarifCourant,
        tarifGroupe: clientResolve.tarifGroupe,
        deviseTarif: clientResolve.deviseTarif,
        montantCharge: clientResolve.montantCharge,
        deviseCharge: clientResolve.deviseCharge,
        penalitePerte: clientResolve.penalitePerte,
        devisePenalite: clientResolve.devisePenalite,
        numeroDebut: debut,
        quantite,
        gradient: gradientLot,
        creePar: session.user.id,
      })
      .returning({ id: jetonLots.id });

    revalidateJetons();
    return {
      ok: true,
      message: `Lot de ${quantite} jeton${quantite > 1 ? "s" : ""} créé (n°${formaterNumero(debut)} à ${formaterNumero(fin)}).`,
      lotId: lot.id,
    };
  } catch (err) {
    console.error("Erreur genererLotAction:", err);
    return { ok: false, error: "Impossible de créer le lot de jetons." };
  }
}

/**
 * Réimprime une sélection de numéros d'un lot existant, sans renuméroter.
 * Saisie au format "41, 43, 50-52".
 */
export async function reimprimerSelectionAction(
  input: unknown
): Promise<JetonActionState & { numeros: number[] }> {
  await requireRole(["gerant", "operateur"]);

  const parsed = reimprimerSelectionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Sélection invalide.",
      numeros: [],
    };
  }

  const { lotId, numeros: numerosSaisie } = parsed.data;
  const numeros = parserPlages(numerosSaisie);
  if (!numeros) {
    return {
      ok: false,
      error: "Sélection de numéros invalide.",
      numeros: [],
    };
  }
  const lot = await getJetonLotById(lotId);
  if (!lot) {
    return { ok: false, error: "Ce lot n'existe pas.", numeros: [] };
  }

  // On vérifie que les numéros demandés appartiennent bien au lot.
  const debut = lot.numeroDebut;
  const fin = lot.numeroDebut + lot.quantite - 1;
  const invalides = numeros.filter((n: number) => n < debut || n > fin);
  if (invalides.length > 0) {
    return {
      ok: false,
      error: `Numéro(s) hors lot : ${invalides
        .map((n) => formaterNumero(n))
        .join(", ")}.`,
      numeros,
    };
  }

  revalidateJetons();
  return {
    ok: true,
    message: `${numeros.length} jeton${numeros.length > 1 ? "s" : ""} prêt(s) à être réimprimé(s).`,
    numeros,
  };
}

/**
 * Duplique un lot : crée un nouveau lot à partir du dernier numéro + 1,
 * avec les mêmes valeurs et dégradé.
 */
export async function dupliquerLotAction(
  input: unknown
): Promise<JetonActionState> {
  const session = await requireRole(["gerant", "operateur"]);

  const parsed = dupliquerLotSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Lot invalide.",
    };
  }

  const { lotId } = parsed.data;
  const lot = await getJetonLotById(lotId);
  if (!lot) {
    return { ok: false, error: "Ce lot n'existe pas." };
  }

  const debut = lot.numeroDebut + lot.quantite; // dernier + 1
  const quantite = lot.quantite;

  const lots = await getJetonLots({ clientId: lot.clientId });
  const conflit = lots.find((l) => {
    const lFin = l.numeroDebut + l.quantite - 1;
    return debut <= lFin && debut + quantite - 1 >= l.numeroDebut;
  });
  if (conflit) {
    return {
      ok: false,
      error: "Impossible de dupliquer : un lot existe déjà sur cette plage.",
    };
  }

  try {
    await db.insert(jetonLots).values({
      clientId: lot.clientId,
      clientNom: lot.clientNom,
      clientSousTitre: lot.clientSousTitre,
      clientTelephone: lot.clientTelephone,
      tarifCourant: lot.tarifCourant,
      tarifGroupe: lot.tarifGroupe,
      deviseTarif: lot.deviseTarif,
      montantCharge: lot.montantCharge,
      deviseCharge: lot.deviseCharge,
      penalitePerte: lot.penalitePerte,
      devisePenalite: lot.devisePenalite,
      numeroDebut: debut,
      quantite,
      gradient: lot.gradient,
      creePar: session.user.id,
    });

    revalidateJetons();
    const fin = debut + quantite - 1;
    return {
      ok: true,
      message: `Lot dupliqué (n°${formaterNumero(debut)} à ${formaterNumero(fin)}).`,
    };
  } catch (err) {
    console.error("Erreur dupliquerLotAction:", err);
    return { ok: false, error: "Impossible de dupliquer le lot." };
  }
}

/**
 * Modifie le dégradé d'un lot existant (utile à la réimpression).
 */
export async function majGradientLotAction(
  input: unknown
): Promise<JetonActionState> {
  await requireRole(["gerant", "operateur"]);

  const parsed = majGradientLotSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dégradé invalide.",
    };
  }

  const { lotId, gradient } = parsed.data;
  const lot = await getJetonLotById(lotId);
  if (!lot) {
    return { ok: false, error: "Ce lot n'existe pas." };
  }

  await db.update(jetonLots).set({ gradient }).where(eq(jetonLots.id, lotId));

  revalidateJetons();
  return { ok: true, message: "Dégradé du lot mis à jour." };
}
