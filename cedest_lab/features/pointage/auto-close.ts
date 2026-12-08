import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/app/db";
import { notifications, pointages, shifts, sites, user } from "@/app/db/schema";
import { notify, notifySafely } from "@/src/features/notifications/notify";
import {
  doitFermerAuto,
  departAutoPour,
  HEURE_CLOTURE_AUTO,
  HEURE_DEPART_AUTO,
} from "@/lib/pointage-policy";
import {
  getKinshasaDateIso,
  getKinshasaDateTime,
  getScheduledClosingTime,
} from "@/lib/time";

const REMINDER_LEAD_MINUTES = 15;

async function notifyReminderOnce({
  userId,
  siteId,
  entityId,
  period,
}: {
  userId: string;
  siteId: string;
  entityId: string;
  period: "arrivee" | "depart";
}): Promise<boolean> {
  const existing = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.type, "pointage_rappel"),
        eq(notifications.entiteType, "pointage_rappel"),
        eq(notifications.entiteId, entityId)
      )
    )
    .limit(1);
  if (existing[0]) return false;

  const result = await notify({
    type: "pointage_rappel",
    data: { periode: period },
    siteRef: siteId,
    entite: { type: "pointage_rappel", id: entityId },
    targetUserId: userId,
  });
  return result.created > 0;
}

export async function sendPointageReminders(now = new Date()): Promise<number> {
  const today = getKinshasaDateIso(now);
  const [shiftsToday, pointagesToday, openPointages] = await Promise.all([
    db
      .select({
        userId: shifts.userId,
        siteId: shifts.siteId,
        openingTime: sites.heureOuverture,
        closingTime: sites.heureFermeture,
      })
      .from(shifts)
      .innerJoin(sites, eq(shifts.siteId, sites.id))
      .where(and(eq(shifts.date, today), eq(sites.actif, true))),
    db
      .select({
        userId: pointages.userId,
      })
      .from(pointages)
      .where(eq(pointages.jour, today)),
    db
      .select({
        userId: pointages.userId,
        jour: pointages.jour,
        siteId: pointages.siteId,
        openingTime: sites.heureOuverture,
        closingTime: sites.heureFermeture,
      })
      .from(pointages)
      .innerJoin(sites, eq(pointages.siteId, sites.id))
      .where(and(eq(pointages.statut, "en_cours"), isNull(pointages.depart))),
  ]);
  const existingByUser = new Map(
    pointagesToday.map((pointage) => [pointage.userId, pointage])
  );
  let sent = 0;

  for (const shift of shiftsToday) {
    if (!shift.openingTime || !shift.closingTime) continue;
    const opening = getKinshasaDateTime(today, shift.openingTime);
    const closing = getScheduledClosingTime(
      today,
      shift.openingTime,
      shift.closingTime
    );
    const pointage = existingByUser.get(shift.userId);

    if (!pointage && now >= new Date(opening.getTime() + REMINDER_LEAD_MINUTES * 60_000) && now < closing) {
      const sentArrival = await notifyReminderOnce({
        userId: shift.userId,
        siteId: shift.siteId,
        entityId: `arrivee:${today}:${shift.userId}`,
        period: "arrivee",
      });
      if (sentArrival) sent += 1;
    }
  }

  for (const pointage of openPointages) {
    if (!pointage.openingTime || !pointage.closingTime) continue;
    const closing = getScheduledClosingTime(
      pointage.jour,
      pointage.openingTime,
      pointage.closingTime
    );
    if (
      closing.getTime() - now.getTime() <= REMINDER_LEAD_MINUTES * 60_000 &&
      now < closing
    ) {
      const sentDeparture = await notifyReminderOnce({
        userId: pointage.userId,
        siteId: pointage.siteId,
        entityId: `depart:${pointage.jour}:${pointage.userId}`,
        period: "depart",
      });
      if (sentDeparture) sent += 1;
    }
  }

  return sent;
}

/**
 * Vérifie si une notification de clôture automatique existe déjà pour ce
 * pointage, afin de n'en émettre qu'une seule par pointage.
 */
async function dejaNotifieAutoClose(pointageId: number): Promise<boolean> {
  const rows = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        eq(notifications.type, "pointage_validation"),
        eq(notifications.entiteType, "pointage"),
        eq(notifications.entiteId, String(pointageId))
      )
    )
    .limit(1);
  return rows.length > 0;
}

export async function closeDuePointages(now = new Date()): Promise<number> {
  const todayIso = getKinshasaDateIso(now);

  const openRows = await db
    .select({
      id: pointages.id,
      userId: pointages.userId,
      jour: pointages.jour,
      arrivee: pointages.arrivee,
      siteId: pointages.siteId,
      siteNom: sites.nom,
      employe: user.name,
    })
    .from(pointages)
    .innerJoin(sites, eq(pointages.siteId, sites.id))
    .innerJoin(user, eq(pointages.userId, user.id))
    .where(and(eq(pointages.statut, "en_cours"), isNull(pointages.depart)));

  let closedCount = 0;
  for (const pointage of openRows) {
    if (!doitFermerAuto({ arrivee: pointage.arrivee, now, dateIso: pointage.jour })) {
      continue;
    }

    const closingTime = departAutoPour({
      arrivee: pointage.arrivee,
      dateIso: pointage.jour,
    });
    const arrivalAfterClose = pointage.arrivee > closingTime;

    const updated = await db
      .update(pointages)
      .set({
        depart: closingTime,
        statut: "a_verifier",
        departAuto: true,
        aVerifier: true,
        autoVu: false,
        motifCorrection: arrivalAfterClose
          ? "Arrivée postérieure à l'heure de fermeture automatique; vérifier le départ."
          : "depart_auto",
        updatedAt: now,
      })
      .where(
        and(
          eq(pointages.id, pointage.id),
          eq(pointages.statut, "en_cours"),
          isNull(pointages.depart)
        )
      )
      .returning({ id: pointages.id });

    if (updated.length === 0) continue;
    closedCount += 1;

    if (!(await dejaNotifieAutoClose(pointage.id))) {
      await notifySafely({
        type: "pointage_validation",
        data: {
          employeNom: pointage.employe,
          detail: arrivalAfterClose
            ? "Arrivée après la fermeture automatique; clôture à l'heure d'arrivée, validation requise."
            : "Départ clôturé automatiquement à 19:30, validation requise.",
        },
        siteRef: pointage.siteId,
        entite: { type: "pointage", id: String(pointage.id) },
      });
    }
  }

  if (closedCount > 0) {
    for (const role of ["gerant", "operateur", "technicien"] as const) {
      revalidatePath(`/dashboard/${role}`);
      revalidatePath(`/dashboard/${role}/pointage`);
      revalidatePath(`/dashboard/${role}/mon-espace`);
    }
    revalidatePath("/dashboard/gerant/paie");
  }

  return closedCount;
}

let dernierPassage = 0;

/**
 * S'assure que les pointages dus sont clôturés, au plus une fois toutes les
 * 60 secondes par instance. La fonction est idempotente : une double
 * exécution n'a aucun effet supplémentaire. En cas d'erreur, on logue et on
 * ne casse jamais l'appelant.
 */
export async function assurerPointagesAJour(): Promise<void> {
  const maintenant = Date.now();
  if (maintenant - dernierPassage < 60_000) return;
  dernierPassage = maintenant;
  try {
    await closeDuePointages();
  } catch (error) {
    console.error("Erreur assurerPointagesAJour:", error);
  }
}
