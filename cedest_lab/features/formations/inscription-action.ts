"use server";

import { z } from "zod";

import { db } from "@/app/db";
import { formations } from "@/app/db/schema";
import { getClientIpHmac } from "@/src/lib/ip-hash";
import { genererCodeInscription, estCodeInscriptionValide } from "@/lib/crypto";
import { eq } from "drizzle-orm";
import {
  creerInscriptionEnBase,
  compterInscriptionsRecentes,
} from "@/features/formations/inscriptions-queries";
import { formationEstPleine } from "@/features/formations/actions";

export type InscriptionActionState = {
  ok?: boolean;
  error?: string;
  code?: string;
  existante?: boolean;
};

const inscriptionSchema = z.object({
  nom: z.string().trim().min(2, "Le nom doit comporter au moins 2 caractères.").max(80),
  telephone: z.string().trim().min(1, "Le téléphone est requis."),
  mode: z.enum(["presentiel", "en_ligne"]),
  formationId: z.coerce.number().int().positive(),
  website: z.string().max(0, "Champ non autorisé.").optional(),
});

/**
 * Crée une inscription publique (sans session).
 * Anti-spam : piège website, 5 inscriptions par heure et par ip_hash.
 * Retourne le code d'inscription.
 */
export async function createInscription(
  input: unknown
): Promise<InscriptionActionState> {
  const parsed = inscriptionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Informations invalides." };
  }

  const data = parsed.data;

  // Champ piège : si rempli, faux succès sans rien enregistrer.
  if (data.website && data.website !== "") {
    return { ok: true, code: "F-0000-00" };
  }

  const ipHash = await getClientIpHmac();

  // Vérification de la formation : publiée et avec prix.
  const pleine = await formationEstPleine(data.formationId);
  if (!pleine) {
    return { ok: false, error: "Cette formation n'est pas ouverte aux inscriptions." };
  }

  // Anti-spam : 5 inscriptions par heure et par ip_hash.
  const deja = await compterInscriptionsRecentes(ipHash, 60);
  if (deja >= 5) {
    return { ok: false, error: "Trop d'inscriptions récentes. Réessayez plus tard." };
  }

  // Générer un code unique (réessai en cas de collision).
  let code = genererCodeInscription();
  let tentatives = 0;
  while (!estCodeInscriptionValide(code) && tentatives < 10) {
    code = genererCodeInscription();
    tentatives += 1;
  }

  const result = await creerInscriptionEnBase({
    formationId: data.formationId,
    nom: data.nom,
    telephone: data.telephone,
    modeChoisi: data.mode,
    code,
    ipHash,
  });

  if (result.existante) {
    const message =
      result.statut === "en_attente"
        ? `Vous êtes déjà inscrit à cette formation. Code : ${result.code}.`
        : `Vous êtes déjà inscrit à cette formation.`;
    return { ok: false, error: message, existante: true, code: result.code };
  }

  return { ok: true, code: result.inscription!.code };
}
