/**
 * Numérotation des jetons de charge.
 *
 * - Les numéros sont entiers positifs, affichés sur 3 chiffres minimum
 *   (037, 038, … 100, 101…).
 * - Un lot est une plage continue [numeroDebut, numeroDebut + quantite - 1].
 * - Deux lots d'un même client ne doivent pas se chevaucher.
 */
import type { JetonLot } from "@/app/db/schema";
import { JETONS_PAR_PLANCHE } from "./gradients";

/** Nombre de chiffres minimum pour l'affichage d'un numéro de jeton. */
export const NUMERO_MIN_CHIFFRES = 3;

/** Découpe une liste de jetons en planches A4, sans planche vide. */
export function decouperEnPlanches<T>(jetons: readonly T[]): T[][] {
  const planches: T[][] = [];
  for (let index = 0; index < jetons.length; index += JETONS_PAR_PLANCHE) {
    planches.push(jetons.slice(index, index + JETONS_PAR_PLANCHE));
  }
  return planches;
}

/** Formate un numéro sur au moins 3 chiffres (zéros à gauche). */
export function formaterNumero(numero: number): string {
  return String(Math.max(1, Math.floor(numero))).padStart(
    NUMERO_MIN_CHIFFRES,
    "0"
  );
}

/** Dernier numéro émis pour un client (fin de la plage la plus haute). */
export function dernierNumeroEmis(
  lots: JetonLot[],
  clientId: number
): number {
  let max = 0;
  for (const lot of lots) {
    if (lot.clientId !== clientId) continue;
    const fin = lot.numeroDebut + lot.quantite - 1;
    if (fin > max) max = fin;
  }
  return max;
}

/**
 * Prochain numéro proposé pour un nouveau lot d'un client :
 * dernier numéro émis + 1 (ou 1 si aucun lot).
 */
export function prochainNumero(lots: JetonLot[], clientId: number): number {
  return dernierNumeroEmis(lots, clientId) + 1;
}

/** Borne d'une plage numérique continue. */
export interface Plage {
  debut: number;
  fin: number;
}

/** Calcule la plage couverte par un lot. */
export function plageLot(lot: JetonLot): Plage {
  return { debut: lot.numeroDebut, fin: lot.numeroDebut + lot.quantite - 1 };
}

/**
 * Détecte si une plage demandée chevauche un lot existant du même client.
 * Retourne le lot en conflit, ou undefined.
 */
export function trouverConflit(
  lots: JetonLot[],
  clientId: number,
  debut: number,
  fin: number
): JetonLot | undefined {
  return lots.find(
    (lot) =>
      lot.clientId === clientId &&
      debut <= lot.numeroDebut + lot.quantite - 1 &&
      fin >= lot.numeroDebut
  );
}

/**
 * Vérifie qu'une plage ne chevauche aucun lot existant du même client.
 * Retourne un message d'erreur descriptif, ou undefined si tout est libre.
 */
export function verifierCheauchement(
  lots: JetonLot[],
  clientId: number,
  debut: number,
  fin: number
): string | undefined {
  const conflit = trouverConflit(lots, clientId, debut, fin);
  if (!conflit) return undefined;
  const c = plageLot(conflit);
  return `Le numéro chevauche le lot existant n°${c.debut} à ${c.fin} pour ce client.`;
}

/** Quantité maximale autorisée par lot. */
export const QUANTITE_MAX_PAR_LOT = 500;

/** Quantité minimale par lot. */
export const QUANTITE_MIN_PAR_LOT = 1;

/**
 * Parse une liste de numéros et plages au format "41, 43, 50-52".
 * Retourne les numéros triés et dédoublonnés, ou undefined si invalide.
 *
 * Syntaxe acceptée :
 * - "41" → un numéro
 * - "41, 43, 50-52" → plusieurs numéros et plages
 * - Les plages sont inclusives (50-52 → 50, 51, 52).
 */
export function parserPlages(saisie: string): number[] | undefined {
  if (!saisie || !saisie.trim()) return undefined;

  const resultats = new Set<number>();
  const morceaux = saisie.split(",");

  for (const morceau of morceaux) {
    const token = morceau.trim();
    if (!token) continue;

    const tiret = token.indexOf("-");
    if (tiret === -1) {
      // Numéro simple
      const n = Number(token);
      if (!Number.isInteger(n) || n < 1) return undefined;
      resultats.add(n);
    } else {
      // Plage debut-fin
      const debutStr = token.slice(0, tiret).trim();
      const finStr = token.slice(tiret + 1).trim();
      const debut = Number(debutStr);
      const fin = Number(finStr);
      if (
        !Number.isInteger(debut) ||
        !Number.isInteger(fin) ||
        debut < 1 ||
        fin < 1 ||
        debut > fin
      ) {
        return undefined;
      }
      // Bornons la plage pour éviter une explosion mémoire accidentelle.
      if (fin - debut > 10_000) return undefined;
      for (let n = debut; n <= fin; n++) resultats.add(n);
    }
  }

  if (resultats.size === 0) return undefined;
  return [...resultats].sort((a, b) => a - b);
}
