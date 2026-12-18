"use server";

import { z } from "zod";
import { eq, and } from "drizzle-orm";

import { db } from "@/app/db";
import { activationCodes, eleves, user, account } from "@/app/db/schema";
import { getClientIpHmac } from "@/src/lib/ip-hash";
import { hashCodeActivation } from "@/lib/crypto";
import { compterRateEvents, enregistrerRateEvent } from "@/features/formations/inscriptions-queries";
import { hashPassword } from "better-auth/crypto";

export type ActiverActionState = {
  ok?: boolean;
  error?: string;
};

const activerSchema = z.object({
  telephone: z.string().trim().min(1, "Le numéro de téléphone est requis."),
  code: z.string().trim().min(1, "Le code d'activation est requis."),
  password: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères."),
  passwordConfirm: z.string(),
});

/**
 * Active un compte élève avec un code d'activation à usage unique.
 * Ne connecte pas automatiquement : redirige vers la connexion après succès.
 */
export async function activerCompte(
  input: unknown
): Promise<ActiverActionState> {
  const parsed = activerSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Informations invalides." };
  }

  const data = parsed.data;
  if (data.password !== data.passwordConfirm) {
    return { ok: false, error: "Les deux mots de passe ne correspondent pas." };
  }

  const ipHash = await getClientIpHmac();

  // Limite : 10 essais par heure et par ip_hash.
  const count = await compterRateEvents("activation", ipHash, 60);
  if (count >= 10) {
    return { ok: false, error: "Trop d'essais. Réessayez plus tard." };
  }

  const telephone = data.telephone.replace(/\D/g, "");
  const emailTech = `${telephone}@eleve.cybercedest.invalid`;

  // Récupérer l'utilisateur par e-mail technique.
  const [utilisateur] = await db
    .select({ id: user.id, email: user.email, role: user.role })
    .from(user)
    .where(eq(user.email, emailTech))
    .limit(1);

  if (!utilisateur || utilisateur.role !== "eleve") {
    await enregistrerRateEvent("activation", ipHash);
    return { ok: false, error: "Numéro ou code incorrect." };
  }

  // Récupérer le code d'activation non utilisé et non échu.
  const [codeRow] = await db
    .select()
    .from(activationCodes)
    .where(
      and(
        eq(activationCodes.userId, utilisateur.id),
        eq(activationCodes.codeHash, hashCodeActivation(data.code)),
        isNull(activationCodes.usedAt)
      )
    )
    .limit(1);

  if (!codeRow || new Date(codeRow.expireAt).getTime() <= Date.now()) {
    await enregistrerRateEvent("activation", ipHash);
    return { ok: false, error: "Numéro ou code incorrect." };
  }

  // Vérifier que le téléphone correspond.
  const [eleveRow] = await db
    .select({ telephone: eleves.telephone })
    .from(eleves)
    .where(eq(eleves.userId, utilisateur.id))
    .limit(1);

  if (!eleveRow || eleveRow.telephone !== telephone) {
    await enregistrerRateEvent("activation", ipHash);
    return { ok: false, error: "Numéro ou code incorrect." };
  }

  // Définir le mot de passe dans la table account (Better Auth credentials).
  const [accountRow] = await db
    .select({ id: account.id })
    .from(account)
    .where(
      and(eq(account.userId, utilisateur.id), eq(account.providerId, "credential"))
    )
    .limit(1);

  const hashed = await hashPassword(data.password);

  if (accountRow) {
    await db
      .update(account)
      .set({ password: hashed, updatedAt: new Date() })
      .where(eq(account.id, accountRow.id));
  } else {
    await db.insert(account).values({
      id: crypto.randomUUID(),
      accountId: utilisateur.id,
      providerId: "credential",
      userId: utilisateur.id,
      password: hashed,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  // Marquer le code comme utilisé et activer le compte.
  await db
    .update(activationCodes)
    .set({ usedAt: new Date() })
    .where(eq(activationCodes.id, codeRow.id));

  await db
    .update(eleves)
    .set({ activeAt: new Date() })
    .where(eq(eleves.userId, utilisateur.id));

  await enregistrerRateEvent("activation", ipHash);

  return { ok: true };
}

function isNull(col: any) {
  return eq(col, null);
}
