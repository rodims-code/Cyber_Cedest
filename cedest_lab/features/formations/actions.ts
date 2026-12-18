"use server";

import { z } from "zod";
import { and, eq, or, ilike, desc, sql, isNull } from "drizzle-orm";

import { db } from "@/app/db";
import {
  formations,
  inscriptionsFormation,
  paiementsFormation,
  compteursRecu,
  caisse,
  user,
  account,
  eleves,
  activationCodes,
  sites,
} from "@/app/db/schema";
import { requireRole } from "@/lib/session";
import {
  canManageFormations,
  canEncaisserFormation,
  canAnnulerPaiementFormation,
  type Role,
} from "@/lib/permissions";
import { dollarsToCents } from "@/lib/crypto";
import { revalidatePath } from "next/cache";
import { getKinshasaDateIso } from "@/lib/time";
import { hashPassword } from "better-auth/crypto";
import { genererNumeroRecu, genererCodeActivation, hashCodeActivation } from "@/lib/crypto";
import { emailDepuisTelephone } from "@/lib/email-par-telephone";
import { notifySafely } from "@/src/features/notifications/notify";
import { getCurrentSite } from "@/lib/current-site";

export type FormationActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
};

const formationSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2, "Le slug est requis (ex. initiation-informatique).")
    .max(100)
    .regex(/^[a-z0-9-]+$/, "Slug invalide : lettres minuscules, chiffres et tirets uniquement."),
  titre: z.string().trim().min(2, "Le titre est requis.").max(150),
  description: z.string().trim().min(10, "La description est requise.").max(2000),
  categorie: z.string().trim().min(1, "La catégorie est requise.").max(100),
  niveau: z.string().trim().min(1, "Le niveau est requis.").max(80),
  prerequis: z.string().trim().min(1, "Les prérequis sont requis.").max(500),
  duree_label: z.string().trim().min(1, "La durée est requise.").max(100),
  mode: z.enum(["presentiel", "en_ligne", "les_deux"]),
  programme: z.string().min(2, "Le programme est requise."), // JSON texte
  certificat: z.boolean().default(false),
  prix_dollars: z
    .string()
    .trim()
    .optional()
    .refine((val) => {
      if (!val || val === "") return true; // pas de prix = nul
      const n = Number(val.replace(",", "."));
      return !Number.isNaN(n) && n >= 0;
    }, "Prix invalide."),
  devise: z.literal("USD"),
  publiee: z.boolean().default(true),
  ordre: z.coerce.number().int().min(0).default(0),
});

function revalidateFormations() {
  revalidatePath("/dashboard/gerant/formations");
  revalidatePath("/formations", "layout");
}

/**
 * Crée une formation. Réservé au gérant.
 */
export async function creerFormation(
  input: unknown
): Promise<FormationActionState> {
  const session = await requireRole(["gerant"]);
  if (!canManageFormations(session.role)) {
    return { ok: false, error: "Réservé au gérant." };
  }

  const parsed = formationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Informations invalides.",
    };
  }

  const data = parsed.data;
  const prixCents = data.prix_dollars
    ? dollarsToCents(Number(data.prix_dollars.replace(",", ".")))
    : null;

  try {
    const [existing] = await db
      .select({ id: formations.id })
      .from(formations)
      .where(eq(formations.slug, data.slug))
      .limit(1);
    if (existing) {
      return { ok: false, error: "Ce slug existe déjà." };
    }

    await db.insert(formations).values({
      slug: data.slug,
      titre: data.titre,
      description: data.description,
      categorie: data.categorie,
      niveau: data.niveau,
      prerequis: data.prerequis,
      duree_label: data.duree_label,
      mode: data.mode,
      programme: data.programme,
      certificat: data.certificat,
      prixCents,
      devise: data.devise,
      publiee: data.publiee,
      ordre: data.ordre,
    });

    revalidateFormations();
    return { ok: true, message: "Formation créée." };
  } catch (err) {
    console.error("Erreur creerFormation:", err);
    return { ok: false, error: "Impossible de créer la formation." };
  }
}

/**
 * Met à jour une formation. Réservé au gérant.
 */
export async function modifierFormation(
  id: number,
  input: unknown
): Promise<FormationActionState> {
  const session = await requireRole(["gerant"]);
  if (!canManageFormations(session.role)) {
    return { ok: false, error: "Réservé au gérant." };
  }

  const parsed = formationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Informations invalides.",
    };
  }

  const data = parsed.data;
  const prixCents = data.prix_dollars
    ? dollarsToCents(Number(data.prix_dollars.replace(",", ".")))
    : null;

  try {
    const [existing] = await db
      .select({ id: formations.id, slug: formations.slug })
      .from(formations)
      .where(eq(formations.id, id))
      .limit(1);
    if (!existing) {
      return { ok: false, error: "Formation introuvable." };
    }
    if (existing.slug !== data.slug) {
      const [doublon] = await db
        .select({ id: formations.id })
        .from(formations)
        .where(eq(formations.slug, data.slug))
        .limit(1);
      if (doublon) {
        return { ok: false, error: "Ce slug existe déjà." };
      }
    }

    await db
      .update(formations)
      .set({
        slug: data.slug,
        titre: data.titre,
        description: data.description,
        categorie: data.categorie,
        niveau: data.niveau,
        prerequis: data.prerequis,
        duree_label: data.duree_label,
        mode: data.mode,
        programme: data.programme,
        certificat: data.certificat,
        prixCents,
        devise: data.devise,
        publiee: data.publiee,
        ordre: data.ordre,
        updatedAt: new Date(),
      })
      .where(eq(formations.id, id));

    revalidateFormations();
    return { ok: true, message: "Formation modifiée." };
  } catch (err) {
    console.error("Erreur modifierFormation:", err);
    return { ok: false, error: "Impossible de modifier la formation." };
  }
}

/** Vérifie qu'une formation est publiée et a un prix (inscription possible). */
export async function formationEstPleine(
  formationId: number
): Promise<{ ok: boolean; prixCents: number | null; titre: string } | null> {
  const [row] = await db
    .select({ id: formations.id, titre: formations.titre, prixCents: formations.prixCents })
    .from(formations)
    .where(
      sql`${formations.id} = ${formationId} AND ${formations.publiee} = true AND ${formations.prixCents} IS NOT NULL`
    )
    .limit(1);
  if (!row) return null;
  return { ok: true, prixCents: row.prixCents, titre: row.titre };
}

/**
 * Recherche d'inscriptions pour l'encaissement (réservé au personnel).
 * Enregistre un événement rate_event en cas d'échec (code non trouvé).
 * Au-delà de 5 échecs par heure et par ip_hash : blocage.
 */
export async function rechercherInscriptionsAction(
  input: unknown
): Promise<{
  ok?: boolean;
  error?: string;
  resultats?: Array<{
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
  }>;
}> {
  const session = await requireRole(["gerant", "operateur", "technicien"]);
  if (!canEncaisserFormation(session.role)) {
    return { ok: false, error: "Réservé au personnel." };
  }

  const schema = z.object({
    terme: z.string().trim().min(1, "Terme de recherche requis."),
    mode: z.enum(["code", "nom"]),
  });

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Informations invalides." };
  }

  const { terme, mode } = parsed.data;
  const { getClientIpHmac } = await import("@/src/lib/ip-hash");
  const { enregistrerRateEvent, compterRateEvents } = await import("./inscriptions-queries");

  const ipHash = await getClientIpHmac();

  if (mode === "code") {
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
      .where(eq(inscriptionsFormation.code, terme))
      .limit(1);

    if (!row) {
      await enregistrerRateEvent("recherche_echec", ipHash);
      const count = await compterRateEvents("recherche_echec", ipHash, 60);
      if (count >= 5) {
        return {
          ok: false,
          error: "Trop d'essais. Réessayez plus tard.",
        };
      }
      return { ok: true, error: "Aucune inscription trouvée avec ce code." };
    }

    return { ok: true, resultats: [row] };
  }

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
    })
    .from(inscriptionsFormation)
    .leftJoin(formations, eq(inscriptionsFormation.formationId, formations.id))
    .where(
      or(
        ilike(inscriptionsFormation.nom, `%${terme}%`),
        ilike(inscriptionsFormation.telephone, `%${terme}%`)
      )
    )
    .orderBy(desc(inscriptionsFormation.createdAt))
    .limit(10);

  return { ok: true, resultats: rows };
}

/**
 * Liste des paiements confirmés aujourd'hui par l'agent connecté.
 */
export async function mesPaiementsDuJourAction(): Promise<{
  ok?: boolean;
  error?: string;
  paiements?: Array<{
    id: number;
    montantCents: number;
    devise: string;
    moyen: string;
    referenceMobile: string | null;
    recuNumero: string;
    statut: string;
    createdAt: Date;
    nom: string;
    titre: string;
  }>;
  totaux?: Record<string, number>;
}> {
  const session = await requireRole(["gerant", "operateur", "technicien"]);
  if (!canEncaisserFormation(session.role)) {
    return { ok: false, error: "Réservé au personnel." };
  }

  const todayIso = getKinshasaDateIso();
  const { getPaiementsDuJourParAgent } = await import("./inscriptions-queries");
  const rows = await getPaiementsDuJourParAgent(session.user.id, todayIso);

  const totaux: Record<string, number> = {};
  for (const p of rows) {
    totaux[p.moyen] = (totaux[p.moyen] || 0) + p.montantCents;
  }

  return { ok: true, paiements: rows, totaux };
}

/**
 * Confirme un paiement de formation en une seule transaction atomique.
 * Réservé au personnel (gerant, operateur, technicien) avec site courant.
 */
export async function confirmerPaiementAction(
  input: unknown
): Promise<{
  ok?: boolean;
  error?: string;
  recuNumero?: string;
  codeActivation?: string; // affiché une seule fois
  compteExistant?: boolean;
  compteActive?: boolean;
}> {
  const session = await requireRole(["gerant", "operateur", "technicien"]);
  if (!canEncaisserFormation(session.role)) {
    return { ok: false, error: "Réservé au personnel." };
  }

  const schema = z.object({
    inscriptionId: z.coerce.number().int().positive(),
    moyen: z.enum(["especes", "mpesa", "airtel", "orange"]),
    referenceMobile: z.string().trim().optional(),
    confirmer: z.literal(true),
  });

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Informations invalides." };
  }

  const data = parsed.data;
  const acteurId = session.user.id;

  const currentSite = await getCurrentSite();
  if (!currentSite.id) {
    return { ok: false, error: "Vous n'êtes affecté à aucun site. Contactez le gérant." };
  }
  const siteId = currentSite.id;

  return await db.transaction(async (tx) => {
    // 1. Recharger l'inscription et verrouiller la ligne.
    const [inscription] = await tx
      .select({
        id: inscriptionsFormation.id,
        code: inscriptionsFormation.code,
        formationId: inscriptionsFormation.formationId,
        nom: inscriptionsFormation.nom,
        telephone: inscriptionsFormation.telephone,
        modeChoisi: inscriptionsFormation.modeChoisi,
        statut: inscriptionsFormation.statut,
        expireAt: inscriptionsFormation.expireAt,
        userId: inscriptionsFormation.userId,
      })
      .from(inscriptionsFormation)
      .where(eq(inscriptionsFormation.id, data.inscriptionId))
      .for("update")
      .limit(1);

    if (!inscription) {
      return { ok: false, error: "Inscription introuvable." };
    }

    // 2. Statut : refuser si payee, annulee ou expiree.
    if (inscription.statut === "payee") {
      return { ok: false, error: "Cette inscription est déjà payée." };
    }
    if (inscription.statut === "annulee") {
      return { ok: false, error: "Cette inscription a été annulée." };
    }
    if (
      inscription.statut === "expiree" ||
      new Date(inscription.expireAt).getTime() <= Date.now()
    ) {
      await tx
        .update(inscriptionsFormation)
        .set({ statut: "expiree" })
        .where(eq(inscriptionsFormation.id, inscription.id));
      return { ok: false, error: "Cette inscription a expiré." };
    }

    // 3. Charger la formation (prix fixe, jamais du client).
    const [formation] = await tx
      .select({
        id: formations.id,
        titre: formations.titre,
        prixCents: formations.prixCents,
        devise: formations.devise,
      })
      .from(formations)
      .where(eq(formations.id, inscription.formationId))
      .limit(1);

    if (!formation || formation.prixCents === null) {
      return { ok: false, error: "Cette formation n'a pas de prix fixé." };
    }

    const montantCents = formation.prixCents;
    const devise = formation.devise;

    // 4. Moyen mobile exige une référence.
    if (
      (data.moyen === "mpesa" || data.moyen === "airtel" || data.moyen === "orange") &&
      !data.referenceMobile
    ) {
      return { ok: false, error: "La référence de transaction est obligatoire pour ce moyen." };
    }

    // 5. Compteur de reçu séquentiel par année (atomique).
    const annee = new Date().getFullYear();
    const [compteur] = await tx
      .insert(compteursRecu)
      .values({ annee, dernier: 1 })
      .onConflictDoUpdate({
        target: compteursRecu.annee,
        set: { dernier: sql`${compteursRecu.dernier} + 1` },
      })
      .returning({ dernier: compteursRecu.dernier });
    const seq = compteur.dernier;
    const recuNumero = genererNumeroRecu(annee, seq);

    // 6. Ligne de caisse : recette, USD, montant = prix, site de l'agent, saisi_par = agent.
    const [caisseRow] = await tx
      .insert(caisse)
      .values({
        siteId,
        date: getKinshasaDateIso(),
        type: "recette",
        libelle: `Formation ${formation.titre} – reçu ${recuNumero}`,
        montant: montantCents,
        devise,
        saisiPar: acteurId,
        statut: "valide",
      })
      .returning({ id: caisse.id });

    // 7. Ligne paiement formation.
    const [paiement] = await tx
      .insert(paiementsFormation)
      .values({
        inscriptionId: inscription.id,
        montantCents,
        devise,
        moyen: data.moyen,
        referenceMobile: data.referenceMobile || null,
        recuAnnee: annee,
        recuSeq: seq,
        recuNumero,
        confirmePar: acteurId,
        siteId,
        caisseId: caisseRow.id,
        statut: "valide",
      })
      .returning();

    // 8. Passer l'inscription à payée.
    await tx
      .update(inscriptionsFormation)
      .set({ statut: "payee" })
      .where(eq(inscriptionsFormation.id, inscription.id));

    // 9. Compte étudiant (1C).
    let codeActivation: string | null = null;
    let compteExistant = false;
    let compteActive = false;
    let userIdEleve = inscription.userId;

    const emailTech = emailDepuisTelephone(inscription.telephone);
    if (!emailTech) {
      return { ok: false, error: "Numéro de téléphone invalide." };
    }

    // Chercher un compte existant par e-mail technique.
    const [existingUser] = await tx
      .select({ id: user.id, role: user.role, email: user.email })
      .from(user)
      .where(eq(user.email, emailTech))
      .limit(1);

    if (existingUser) {
      compteExistant = true;
      userIdEleve = existingUser.id;
      // Vérifier si ligne eleves existe et si activé.
      const [eleveRow] = await tx
        .select({ activeAt: eleves.activeAt })
        .from(eleves)
        .where(eq(eleves.userId, existingUser.id))
        .limit(1);
      if (eleveRow && eleveRow.activeAt) {
        compteActive = true;
      } else {
        // Compte existe mais non activé : invalider anciens codes, en générer un nouveau.
        await tx
          .update(activationCodes)
          .set({ usedAt: new Date() })
          .where(
            and(eq(activationCodes.userId, existingUser.id), isNull(activationCodes.usedAt))
          );
        const code = genererCodeActivation();
        codeActivation = code;
        await tx.insert(activationCodes).values({
          userId: existingUser.id,
          codeHash: hashCodeActivation(code),
          expireAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          creePar: acteurId,
        });
      }
      // Lier l'inscription à ce compte si ce n'est pas déjà fait.
      if (inscription.userId !== existingUser.id) {
        await tx
          .update(inscriptionsFormation)
          .set({ userId: existingUser.id })
          .where(eq(inscriptionsFormation.id, inscription.id));
      }
    } else {
      // Aucun compte : créer l'utilisateur élève + ligne eleves + code d'activation.
      const motDePasse = crypto.randomUUID();
      const hashed = await hashPassword(motDePasse);
      const [u] = await tx
        .insert(user)
        .values({
          id: crypto.randomUUID(),
          name: inscription.nom,
          email: emailTech,
          emailVerified: false,
          role: "eleve",
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning({ id: user.id });
      userIdEleve = u.id;

      await tx.insert(eleves).values({
        userId: u.id,
        telephone: inscription.telephone,
        nom: inscription.nom,
        activeAt: null,
        createdAt: new Date(),
      });

      await tx.insert(account).values({
        id: crypto.randomUUID(),
        accountId: u.id,
        providerId: "credential",
        userId: u.id,
        password: hashed,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const code = genererCodeActivation();
      codeActivation = code;
      await tx.insert(activationCodes).values({
        userId: u.id,
        codeHash: hashCodeActivation(code),
        expireAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        creePar: acteurId,
      });

      await tx
        .update(inscriptionsFormation)
        .set({ userId: u.id })
        .where(eq(inscriptionsFormation.id, inscription.id));
    }

    // 10. Notification au gérant (une seule par paiement).
    try {
      await notifySafely({
        type: "demande_formation",
        data: {
          leadNom: inscription.nom,
          leadTelephone: inscription.telephone,
          detail: `Paiement formation ${recuNumero} : ${inscription.nom} – ${formation.titre} – ${(montantCents / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD – confirmé par ${acteurId} (site ${siteId})`,
        },
        siteRef: siteId,
        actorId: acteurId,
        entite: { type: "paiement_formation", id: String(paiement.id) },
      });
    } catch {
      // notification non bloquante
    }

    return {
      ok: true,
      recuNumero,
      codeActivation: codeActivation ?? undefined,
      compteExistant,
      compteActive,
    };
  });
}

/**
 * Annule un paiement de formation (gérant seul, motif obligatoire).
 * Marque le paiement en annule, annule la ligne de caisse liée,
 * repasse l'inscription en annulee, désactive l'accès élève.
 */
export async function annulerPaiementAction(
  input: unknown
): Promise<{ ok?: boolean; error?: string; message?: string }> {
  const session = await requireRole(["gerant"]);
  if (!canAnnulerPaiementFormation(session.role)) {
    return { ok: false, error: "Réservé au gérant." };
  }

  const schema = z.object({
    paiementId: z.coerce.number().int().positive(),
    motifAnnulation: z
      .string()
      .trim()
      .min(1, "Le motif est obligatoire.")
      .max(500),
  });

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Informations invalides." };
  }

  const { paiementId, motifAnnulation } = parsed.data;

  return await db.transaction(async (tx) => {
    const [paiement] = await tx
      .select({
        id: paiementsFormation.id,
        statut: paiementsFormation.statut,
        inscriptionId: paiementsFormation.inscriptionId,
        caisseId: paiementsFormation.caisseId,
        recuNumero: paiementsFormation.recuNumero,
        montantCents: paiementsFormation.montantCents,
      })
      .from(paiementsFormation)
      .where(eq(paiementsFormation.id, paiementId))
      .limit(1);

    if (!paiement) {
      return { ok: false, error: "Paiement introuvable." };
    }
    if (paiement.statut === "annule") {
      return { ok: false, error: "Ce paiement est déjà annulé." };
    }

    // Annuler le paiement
    await tx
      .update(paiementsFormation)
      .set({
        statut: "annule",
        annulePar: session.user.id,
        annuleAt: new Date(),
        motifAnnulation,
      })
      .where(eq(paiementsFormation.id, paiementId));

    // Annuler la ligne de caisse liée
    if (paiement.caisseId) {
      await tx
        .update(caisse)
        .set({
          statut: "annule",
          annulePar: session.user.id,
          motifAnnulation,
          annuleAt: new Date(),
        })
        .where(eq(caisse.id, paiement.caisseId));
    }

    // Repasser l'inscription en annulee
    if (paiement.inscriptionId) {
      await tx
        .update(inscriptionsFormation)
        .set({ statut: "annulee" })
        .where(eq(inscriptionsFormation.id, paiement.inscriptionId));
    }

    // Désactiver l'accès élève (marquer activeAt comme nul si compte existe)
    if (paiement.inscriptionId) {
      const [inscription] = await tx
        .select({ userId: inscriptionsFormation.userId })
        .from(inscriptionsFormation)
        .where(eq(inscriptionsFormation.id, paiement.inscriptionId))
        .limit(1);
      if (inscription?.userId) {
        await tx
          .update(eleves)
          .set({ activeAt: null })
          .where(eq(eleves.userId, inscription.userId));
      }
    }

    // Notification au gérant
    try {
      await notifySafely({
        type: "demande_formation",
        data: {
          leadNom: "Annulation",
          detail: `Annulation paiement ${paiement.recuNumero} : ${paiement.montantCents / 100} USD – motif : ${motifAnnulation}`,
        },
        actorId: session.user.id,
        entite: { type: "paiement_formation", id: String(paiementId) },
      });
    } catch {
      // notification non bloquante
    }

    return { ok: true, message: "Paiement annulé." };
  });
}

/**
 * Liste des paiements pour le gérant (filtres).
 */
export async function listerPaiementsGerantAction(
  input: unknown
): Promise<{
  ok?: boolean;
  error?: string;
  paiements?: Array<{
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
  }>;
  totauxUsd?: number;
}> {
  const session = await requireRole(["gerant"]);
  if (!canAnnulerPaiementFormation(session.role)) {
    return { ok: false, error: "Réservé au gérant." };
  }

  const { z } = await import("zod");
  const schema = z.object({
    dateDebut: z.string().optional(),
    dateFin: z.string().optional(),
    agentId: z.string().optional(),
    siteId: z.string().optional(),
    statut: z.enum(["valide", "annule"]).optional(),
  });

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Informations invalides." };
  }

  const { listerPaiementsGerant } = await import("./inscriptions-queries");
  const rows = await listerPaiementsGerant(parsed.data);

  const totauxUsd = rows.reduce((sum, p) => sum + p.montantCents, 0);

  return { ok: true, paiements: rows, totauxUsd };
}
