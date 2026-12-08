/**
 * Schémas Zod partagés entre le formulaire et les Server Actions du
 * générateur de jetons.
 *
 * Les montants sont des entiers et la devise est toujours explicite.
 */
import { z } from "zod";

import type { Devise } from "@/lib/format";
import { GRADIENT_PAR_DEFAUT, JETON_GRADIENTS } from "@/src/features/jetons/gradients";
import {
  QUANTITE_MAX_PAR_LOT,
  QUANTITE_MIN_PAR_LOT,
} from "@/src/features/jetons/numbering";

const deviseSchema: z.ZodType<Devise> = z.enum(["CDF", "USD"]);

const gradientIds = JETON_GRADIENTS.map((g) => g.id) as unknown as readonly [
  string,
  ...string[],
];
const gradientIdSchema = z.enum(gradientIds);

/**
 * Fiche client de jetons (création / modification).
 * Les valeurs sont ensuite snapshottées dans chaque lot.
 */
export const jetonClientSchema = z.object({
  id: z.string().optional(), // présent quand on modifie un client existant
  nom: z
    .string()
    .trim()
    .min(1, "Le nom du client est requis.")
    .max(100, "Le nom est trop long."),
  sousTitre: z
    .string()
    .trim()
    .min(1, "Le sous-titre est requis.")
    .max(100, "Le sous-titre est trop long.")
    .default("CHARGE TELEPHONE & POWER"),
  telephone: z.string().trim().max(30, "Le téléphone est trop long.").optional().nullable(),
  tarifCourant: z
    .number()
    .int("Le tarif doit être un entier.")
    .min(0, "Le tarif ne peut pas être négatif.")
    .default(500),
  tarifGroupe: z
    .number()
    .int("Le tarif doit être un entier.")
    .min(0, "Le tarif ne peut pas être négatif.")
    .default(1000),
  deviseTarif: deviseSchema.default("CDF"),
  // Montant de la charge téléphonique (optionnel).
  montantCharge: z
    .number()
    .int("Le montant de la charge doit être un entier.")
    .min(0, "Le montant de la charge ne peut pas être négatif.")
    .nullable()
    .optional()
    .default(0),
  deviseCharge: deviseSchema.default("CDF"),
  penalitePerte: z
    .number()
    .int("Le montant doit être un entier.")
    .min(0, "Le montant ne peut pas être négatif.")
    .default(5),
  devisePenalite: deviseSchema.default("USD"),
  gradientDefaut: gradientIdSchema.default(GRADIENT_PAR_DEFAUT),
  actif: z.boolean().default(true),
});

export type JetonClientInput = z.infer<typeof jetonClientSchema>;

/**
 * Génération d'un lot.
 * Soit on sélectionne un client existant (clientId), soit on en crée un
 * nouveau (champs du client sans id).
 */
export const genererLotSchema = z.object({
  // Sélection client
  clientId: z.string().trim().min(1).optional().nullable(),
  // Données du client si création (ignoré si clientId présent)
  client: jetonClientSchema.pick({
    nom: true,
    sousTitre: true,
    telephone: true,
    tarifCourant: true,
    tarifGroupe: true,
    deviseTarif: true,
    montantCharge: true,
    deviseCharge: true,
    penalitePerte: true,
    devisePenalite: true,
    gradientDefaut: true,
  }).optional(),

  quantite: z
    .number()
    .int("La quantité doit être un entier.")
    .min(QUANTITE_MIN_PAR_LOT, `Minimum ${QUANTITE_MIN_PAR_LOT} jeton.`)
    .max(QUANTITE_MAX_PAR_LOT, `Maximum ${QUANTITE_MAX_PAR_LOT} jetons par lot.`),

  numeroDebut: z
    .number()
    .int("Le numéro de départ doit être un entier.")
    .min(1, "Le numéro de départ doit être >= 1."),

  gradient: gradientIdSchema.default(GRADIENT_PAR_DEFAUT),
});

export type GenererLotInput = z.infer<typeof genererLotSchema>;

/**
 * Réimpression d'une sélection de numéros (sans renuméroter).
 * Saisie au format "41, 43, 50-52".
 */
export const reimprimerSelectionSchema = z.object({
  lotId: z.number().int().positive(),
  numeros: z
    .string()
    .trim()
    .min(1, "Saisissez au moins un numéro."),
});

export type ReimprimerSelectionInput = z.infer<
  typeof reimprimerSelectionSchema
>;

/** Dupliquer un lot : crée un nouveau lot à partir du dernier numéro + 1. */
export const dupliquerLotSchema = z.object({
  lotId: z.number().int().positive(),
});

export type DupliquerLotInput = z.infer<typeof dupliquerLotSchema>;

/** Modification du dégradé d'un lot (réimpression). */
export const majGradientLotSchema = z.object({
  lotId: z.number().int().positive(),
  gradient: gradientIdSchema,
});

export type MajGradientLotInput = z.infer<typeof majGradientLotSchema>;
