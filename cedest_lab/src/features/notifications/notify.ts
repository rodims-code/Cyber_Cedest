/**
 * Point d'entrée unique des notifications : `notify(event)`.
 */
import { db } from "@/app/db";
import { notifications, user } from "@/app/db/schema";
import type { LeadType } from "@/lib/permissions";
import { isRole } from "@/lib/permissions";
import { eq } from "drizzle-orm";
import {
  NOTIFICATION_CATALOG,
  leadNotificationType,
  type NotifyEvent,
} from "./catalog";
import { resolveRecipients, resolveSite } from "./resolve";

export type NotifyResult = { created: number };

export async function notify(event: NotifyEvent): Promise<NotifyResult> {
  const entry = NOTIFICATION_CATALOG[event.type];
  const data = event.data ?? {};

  const site = await resolveSite(event.siteRef);
  const siteNom = site?.nom ?? data.siteNom ?? null;

  const recipients = event.targetUserId
    ? await db
        .select({ id: user.id, role: user.role })
        .from(user)
        .where(eq(user.id, event.targetUserId))
        .then((rows) =>
          rows
            .filter((recipient) => isRole(recipient.role))
            .map((recipient) => ({
              id: recipient.id,
              role: isRole(recipient.role) ? recipient.role : null,
            }))
        )
    : await resolveRecipients(
        entry.recipients,
        site?.id ?? null,
        event.actorId ?? null
      );

  if (recipients.length === 0) {
    if (event.targetUserId) {
      throw new Error(`Destinataire de notification introuvable : ${event.targetUserId}`);
    }
    return { created: 0 };
  }

  const rows = recipients.map((recipient) => ({
    userId: recipient.id,
    type: event.type,
    titre: entry.titre(data),
    corps: entry.corps({ ...data, siteNom: siteNom ?? undefined }),
    href: entry.href(data, recipient.role),
    entiteType: event.entite?.type ?? null,
    entiteId: event.entite?.id ?? null,
    siteId: site?.id ?? null,
    priorite: entry.priorite,
  }));

  const inserted = await db
    .insert(notifications)
    .values(rows)
    .onConflictDoNothing()
    .returning({ id: notifications.id });

  return { created: inserted.length };
}

/** Comme `notify`, mais avale l'erreur (logge seulement). */
export async function notifySafely(event: NotifyEvent): Promise<void> {
  try {
    await notify(event);
  } catch (error) {
    console.error("Erreur notify():", error);
  }
}

/** Déclencheur « nouvelle demande » */
export async function notifyLeadCreated(lead: {
  id: number;
  numero?: number;
  type: LeadType;
  nom: string;
  telephone: string;
  site: string | null;
}): Promise<void> {
  await notifySafely({
    type: leadNotificationType(lead.type),
    data: {
      leadId: lead.id,
      leadNumero: lead.numero,
      leadType: lead.type,
      leadNom: lead.nom,
      leadTelephone: lead.telephone,
    },
    siteRef: lead.site,
    entite: { type: "lead", id: String(lead.id) },
  });
}

export { NOTIFICATION_CATALOG };
