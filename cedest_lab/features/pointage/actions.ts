"use server";

import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { db } from "@/app/db";
import { pointages, sites } from "@/app/db/schema";
import { getActiveSiteById } from "@/features/sites/queries";
import {
  canPunchFromHere,
  isWithinSiteHours,
} from "@/lib/pointage-policy";
import { assurerPointagesAJour } from "@/features/pointage/auto-close";
import { requireRole } from "@/lib/session";
import { getCurrentSite } from "@/lib/current-site";
import { notifySafely } from "@/src/features/notifications/notify";
import {
  diffHeures,
  formatDuree,
  getKinshasaDateTime,
  formatHeureKinshasa,
  getKinshasaDateIso,
  parseTimeOfDay,
} from "@/lib/time";

export type PunchState = {
  ok?: boolean;
  error?: string;
  message?: string;
};

const PUNCH_ROLES = ["gerant", "operateur", "technicien"] as const;

function revalidatePointage() {
  for (const role of PUNCH_ROLES) {
    revalidatePath(`/dashboard/${role}`);
    revalidatePath(`/dashboard/${role}/pointage`);
    revalidatePath(`/dashboard/${role}/mon-espace`);
  }
  revalidatePath("/dashboard/gerant/paie");
}

async function getPunchContext() {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for");

  return {
    ip: forwarded?.split(",")[0]?.trim() ?? headerList.get("x-real-ip"),
    userAgent: headerList.get("user-agent"),
  };
}

/**
 * Pointage d'arrivée.
 *
 * - L'heure vient exclusivement de `new Date()` côté serveur.
 * - Le site est résolu côté serveur via `getCurrentSite()` : le planning
 *   pour opérateur/technicien, le site choisi dans le sélecteur pour le
 *   gérant. Aucun champ envoyé par le client ne peut définir le site.
 * - Sans site actif (aucun poste aujourd'hui, ou vue cumulée pour le
 *   gérant), l'arrivée est refusée.
 * - Un seul pointage peut être ouvert à la fois (index partiel en base).
 */
export async function punchInAction(): Promise<PunchState> {
  const session = await requireRole([...PUNCH_ROLES]);

  await assurerPointagesAJour();

  const now = new Date();
  const todayIso = getKinshasaDateIso(now);

  const existing = await db
    .select({
      id: pointages.id,
      arrivee: pointages.arrivee,
      siteNom: sites.nom,
    })
    .from(pointages)
    .innerJoin(sites, eq(pointages.siteId, sites.id))
    .where(
      and(
        eq(pointages.userId, session.user.id),
        eq(pointages.statut, "en_cours"),
        isNull(pointages.depart)
      )
    )
    .limit(1);

  const open = existing[0];
  if (open) {
    return {
      ok: false,
      error: `Vous avez déjà un pointage ouvert depuis ${formatHeureKinshasa(
        open.arrivee
      )} à ${open.siteNom}. Pointez d'abord le départ.`,
    };
  }

  const alreadyRecordedToday = await db
    .select({ id: pointages.id })
    .from(pointages)
    .where(
      and(
        eq(pointages.userId, session.user.id),
        eq(pointages.jour, todayIso),
        eq(pointages.doublon, false)
      )
    )
    .limit(1);
  if (alreadyRecordedToday[0]) {
    return {
      ok: false,
      error:
        "Un pointage existe déjà pour aujourd'hui. Demandez une correction au gérant si nécessaire.",
    };
  }

  const policy = canPunchFromHere(await getPunchContext());
  if (!policy.allowed) {
    return {
      ok: false,
      error:
        policy.reason ??
        "Le pointage n'est pas autorisé depuis ce poste de travail.",
    };
  }

  // Source unique de vérité : résolution côté serveur, jamais le client.
  const resolved = await getCurrentSite();
  const site = resolved.id ? await getActiveSiteById(resolved.id) : null;

  if (!site) {
    return {
      ok: false,
      error:
        session.role === "gerant"
          ? "Choisissez un site précis dans le sélecteur pour pointer votre arrivée."
          : "Aucun poste aujourd'hui. Vous ne pouvez pas pointer.",
    };
  }

  if (
    !isWithinSiteHours(now, todayIso, {
      openingTime: site.heureOuverture,
      closingTime: site.heureFermeture,
    })
  ) {
    return {
      ok: false,
      error: site.heureOuverture && site.heureFermeture
        ? `Le pointage est possible entre ${site.heureOuverture} et ${site.heureFermeture} (heure de Kinshasa).`
        : "Les horaires de ce site sont invalides. Contactez le gérant.",
    };
  }

  try {
    await db.insert(pointages).values({
      userId: session.user.id,
      siteId: site.id,
      date: todayIso,
      jour: todayIso,
      arrivee: now,
      statut: "en_cours",
    });
  } catch (error) {
    // Course entre deux clics : l'index partiel a déjà bloqué un pointage ouvert.
    if ((error as { code?: string }).code === "23505") {
      return {
        ok: false,
        error:
          "Un pointage vient d'être enregistré. Rechargez la page avant de réessayer.",
      };
    }

    console.error("Erreur pointage arrivée:", error);
    return {
      ok: false,
      error: "Le pointage de l'arrivée a échoué. Réessayez.",
    };
  }

  revalidatePointage();

  return {
    ok: true,
    message: `Arrivée pointée à ${formatHeureKinshasa(now)} · ${site.nom}.`,
  };
}

/**
 * Pointage de départ.
 *
 * Le départ est impossible sans arrivée : on met à jour le pointage ouvert,
 * jamais un autre. L'heure reste celle du serveur.
 */
export async function punchOutAction(): Promise<PunchState> {
  const session = await requireRole([...PUNCH_ROLES]);

  await assurerPointagesAJour();

  const policy = canPunchFromHere(await getPunchContext());
  if (!policy.allowed) {
    return {
      ok: false,
      error:
        policy.reason ??
        "Le pointage n'est pas autorisé depuis ce poste de travail.",
    };
  }

  const now = new Date();

  const existing = await db
    .select({
      id: pointages.id,
      arrivee: pointages.arrivee,
      siteNom: sites.nom,
    })
    .from(pointages)
    .innerJoin(sites, eq(pointages.siteId, sites.id))
    .where(
      and(
        eq(pointages.userId, session.user.id),
        eq(pointages.statut, "en_cours"),
        isNull(pointages.depart)
      )
    )
    .limit(1);

  const open = existing[0];
  if (!open) {
    return {
      ok: true,
      message:
        "Votre départ a été fixé automatiquement à 19:30 et soumis au gérant.",
    };
  }

  const updated = await db
    .update(pointages)
    .set({
      depart: now,
      statut: "a_verifier",
      aVerifier: true,
      departAuto: false,
      autoVu: false,
      updatedAt: now,
    })
    .where(
      and(
        eq(pointages.id, open.id),
        eq(pointages.statut, "en_cours"),
        isNull(pointages.depart)
      )
    )
    .returning({ id: pointages.id });

  if (updated.length === 0) {
    return {
      ok: false,
      error: "Ce pointage est déjà clôturé. Rechargez la page.",
    };
  }

  revalidatePointage();
  await notifySafely({
    type: "pointage_validation",
    data: { employeNom: session.user.name },
    siteRef: open.siteNom,
    entite: { type: "pointage", id: String(open.id) },
    actorId: session.user.id,
  });

  const heures = diffHeures(open.arrivee, now);

  return {
    ok: true,
    message: `Départ pointé à ${formatHeureKinshasa(now)} · ${formatDuree(
      heures
    )} en attente de validation à ${open.siteNom}.`,
  };
}

export async function requestPointageCorrectionAction(
  formData: FormData
): Promise<PunchState> {
  const session = await requireRole([...PUNCH_ROLES]);
  const id = Number(formData.get("id"));
  const motif = String(formData.get("motif") ?? "").trim();
  if (!Number.isSafeInteger(id) || id <= 0) {
    return { error: "Pointage invalide." };
  }
  if (motif.length < 5 || motif.length > 500) {
    return { error: "Expliquez la correction en 5 à 500 caractères." };
  }

  const rows = await db
    .select({
      id: pointages.id,
      siteId: pointages.siteId,
      aVerifier: pointages.aVerifier,
    })
    .from(pointages)
    .where(
      and(
        eq(pointages.id, id),
        eq(pointages.userId, session.user.id),
        isNotNull(pointages.depart)
      )
    )
    .limit(1);
  const pointage = rows[0];
  if (!pointage) return { error: "Pointage fermé introuvable." };
  if (pointage.aVerifier) {
    return { error: "Une demande de vérification est déjà en cours." };
  }

  await db
    .update(pointages)
    .set({
      statut: "a_verifier",
      aVerifier: true,
      validePar: null,
      valideLe: null,
      motifCorrection: motif,
      updatedAt: new Date(),
    })
    .where(eq(pointages.id, id));

  revalidatePointage();
  await notifySafely({
    type: "pointage_validation",
    data: { employeNom: session.user.name, detail: motif },
    siteRef: pointage.siteId,
    entite: { type: "pointage", id: String(id) },
    actorId: session.user.id,
  });
  return { ok: true, message: "Votre demande a été envoyée au gérant." };
}

export async function markAutoPointageSeenAction(
  formData: FormData
): Promise<PunchState> {
  const session = await requireRole([...PUNCH_ROLES]);
  const id = Number(formData.get("id"));
  if (!Number.isSafeInteger(id) || id <= 0) {
    return { error: "Pointage invalide." };
  }

  const updated = await db
    .update(pointages)
    .set({ autoVu: true, updatedAt: new Date() })
    .where(
      and(
        eq(pointages.id, id),
        eq(pointages.userId, session.user.id),
        eq(pointages.departAuto, true),
        eq(pointages.autoVu, false)
      )
    )
    .returning({ id: pointages.id });
  if (updated.length === 0) {
    return { error: "Ce départ automatique est déjà marqué comme vu." };
  }

  revalidatePointage();
  return { ok: true, message: "Départ automatique marqué comme vu." };
}

export async function validatePointageAction(
  formData: FormData
): Promise<PunchState> {
  const session = await requireRole(["gerant"]);
  const id = Number(formData.get("id"));
  if (!Number.isSafeInteger(id) || id <= 0) {
    return { error: "Pointage invalide." };
  }

  const rows = await db
    .select({
      id: pointages.id,
      userId: pointages.userId,
      siteId: pointages.siteId,
      jour: pointages.jour,
      arrivee: pointages.arrivee,
      depart: pointages.depart,
      siteNom: sites.nom,
    })
    .from(pointages)
    .innerJoin(sites, eq(pointages.siteId, sites.id))
    .where(
      and(
        eq(pointages.id, id),
        eq(pointages.aVerifier, true),
        isNull(pointages.valideLe)
      )
    )
    .limit(1);
  const pointage = rows[0];
  if (!pointage || !pointage.depart) {
    return { error: "Ce pointage n'attend pas de validation." };
  }

  const arrivalTime = String(formData.get("arrivee") ?? "").trim();
  const departureTime = String(formData.get("depart") ?? "").trim();
  let arrivee = pointage.arrivee;
  let depart = pointage.depart;
  let corrected = false;

  if (arrivalTime || departureTime) {
    if (!arrivalTime || !departureTime) {
      return { error: "Saisissez les deux heures pour corriger le pointage." };
    }

    try {
      const arrivalMinute = parseTimeOfDay(arrivalTime);
      const departureMinute = parseTimeOfDay(departureTime);
      if (arrivalMinute === null || departureMinute === null) {
        return { error: "Les heures doivent respecter le format HH:mm." };
      }
      arrivee = getKinshasaDateTime(pointage.jour, arrivalTime);
      depart = getKinshasaDateTime(
        pointage.jour,
        departureTime,
        departureMinute < arrivalMinute
      );
      corrected =
        arrivee.getTime() !== pointage.arrivee.getTime() ||
        depart.getTime() !== pointage.depart.getTime();
    } catch (error) {
      console.error("Erreur de conversion des heures de pointage:", error);
      return { error: "Impossible de convertir ces heures." };
    }
  }

  const now = new Date();
  if (depart < arrivee || arrivee > now || depart > now) {
    return { error: "Les heures doivent être cohérentes et ne pas dépasser l'heure actuelle." };
  }

  const updated = await db
    .update(pointages)
    .set({
      arrivee,
      depart,
      statut: "termine",
      aVerifier: false,
      validePar: session.user.id,
      valideLe: now,
      corrigePar: corrected ? session.user.id : undefined,
      corrigeLe: corrected ? now : undefined,
      motifCorrection: corrected
        ? String(formData.get("motif") ?? "").trim() ||
          "Correction validée par le gérant"
        : undefined,
      updatedAt: now,
    })
    .where(
      and(
        eq(pointages.id, id),
        eq(pointages.aVerifier, true),
        isNull(pointages.valideLe)
      )
    )
    .returning({ id: pointages.id });

  if (updated.length === 0) {
    return { error: "Ce pointage vient d'être traité. Rechargez la page." };
  }

  revalidatePointage();
  await notifySafely({
    type: "heures_corrigees",
    data: { detail: corrected ? "Vos heures ont été corrigées et validées." : "Vos heures ont été validées." },
    siteRef: pointage.siteId,
    entite: { type: "pointage", id: String(id) },
    actorId: session.user.id,
    targetUserId: pointage.userId,
  });
  return {
    ok: true,
    message: `Pointage validé pour ${formatHeureKinshasa(arrivee)}–${formatHeureKinshasa(depart)} à ${pointage.siteNom}.`,
  };
}
