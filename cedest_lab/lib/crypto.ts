/**
 * Fonctions pures pour les formations (Phase 1).
 * Aucun effet de bord, facilement testables.
 */
import { createHmac, randomBytes } from "node:crypto";

/** Alphabet sans ambiguïté (pas de 0, 1, I, L, O, U). */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** Convertit un montant en dollars (ex. 25 ou 25,50) en centimes entiers. */
export function dollarsToCents(dollars: number): number {
  return Math.round(dollars * 100);
}

/** Convertit des centimes en dollars. */
export function centsToDollars(cents: number): number {
  return cents / 100;
}

/** Formate un prix en centimes pour l'affichage (« 25 USD » ou « 25,50 USD »). */
export function formatPrix(cents: number | null): string | null {
  if (cents === null || cents === undefined) return null;
  const dollars = centsToDollars(cents);
  return `${dollars.toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} USD`;
}

/**
 * Génère un code d'inscription à 6 caractères, affiché `F-XXXX-XX`.
 * Générateur cryptographique (randomBytes), réessai en cas de collision
 * à gérer par l'appelant.
 */
export function genererCodeInscription(): string {
  const bytes = randomBytes(6);
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `F-${code.slice(0, 4)}-${code.slice(4)}`;
}

/**
 * Génère un code d'activation à 8 caractères, affiché `XXXX-XXXX`.
 */
export function genererCodeActivation(): string {
  const bytes = randomBytes(8);
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Génère le numéro de reçu séquentiel : `R-2026-0042`. */
export function genererNumeroRecu(annee: number, seq: number): string {
  return `R-${annee}-${String(seq).padStart(4, "0")}`;
}

/** Vérifie le format d'un code d'inscription (`F-XXXX-XX`). */
export function estCodeInscriptionValide(code: string): boolean {
  return /^F-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{2}$/.test(
    code
  );
}

/** Vérifie le format d'un code d'activation (`XXXX-XXXX`). */
export function estCodeActivationValide(code: string): boolean {
  return /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/.test(
    code
  );
}

/** Hash HMAC-SHA256 d'un code d'activation avec BETTER_AUTH_SECRET. */
export function hashCodeActivation(code: string): string {
  const secret = process.env.BETTER_AUTH_SECRET || "default_fallback_secret_cedest";
  return createHmac("sha256", secret).update(code).digest("hex");
}

/** Vérifie qu'une date d'expiration est dépassée. */
export function estExpirée(expireAt: Date | string): boolean {
  return new Date(expireAt).getTime() <= Date.now();
}
