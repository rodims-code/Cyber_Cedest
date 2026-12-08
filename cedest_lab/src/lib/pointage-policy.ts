import {
  getKinshasaDateIso,
  getKinshasaDateTime,
  getScheduledClosingTime,
  parseTimeOfDay,
} from "./time";

export type PunchContext = {
  ip?: string | null;
  userAgent?: string | null;
};

export type SiteHours = {
  openingTime: string | null;
  closingTime: string | null;
};

export type PunchPolicyResult = {
  allowed: boolean;
  reason?: string;
};

export function canPunchFromHere(_context: PunchContext = {}): PunchPolicyResult {
  void _context;
  return { allowed: true };
}

export function validateSiteHours(
  openingTime: string,
  closingTime: string
): string | null {
  if (parseTimeOfDay(openingTime) === null || parseTimeOfDay(closingTime) === null) {
    return "Saisissez des heures valides au format HH:mm.";
  }
  if (openingTime === closingTime) {
    return "L'ouverture et la fermeture ne peuvent pas être à la même heure.";
  }
  return null;
}

export function isWithinSiteHours(
  now: Date,
  dateIso: string,
  { openingTime, closingTime }: SiteHours
): boolean {
  if (!openingTime || !closingTime) return true;

  const openingMinute = parseTimeOfDay(openingTime);
  const closingMinute = parseTimeOfDay(closingTime);
  if (openingMinute === null || closingMinute === null || openingMinute === closingMinute) {
    return false;
  }

  const opening = getKinshasaDateTime(dateIso, openingTime);
  const closing = getScheduledClosingTime(dateIso, openingTime, closingTime);
  return now >= opening && now < closing;
}

export function shouldAutoClosePointage({
  arrivee,
  now,
  dateIso,
  openingTime,
  closingTime,
}: {
  arrivee: Date;
  now: Date;
  dateIso: string;
  openingTime: string | null;
  closingTime: string | null;
}): boolean {
  if (!openingTime || !closingTime) return false;
  const closing = getScheduledClosingTime(dateIso, openingTime, closingTime);
  return now >= closing && arrivee <= now;
}

/** Heure au-delà de laquelle un pointage du jour en cours est clôturé (défaut 23:00). */
export const HEURE_CLOTURE_AUTO = "23:00";

/** Heure de départ automatique (défaut 19:30), appliquée au jour d'arrivée. */
export const HEURE_DEPART_AUTO = "19:30";

/**
 * Détermine si un pointage ouvert doit être clôturé automatiquement.
 * Pure (aucune base) : testable sans base distante.
 *
 * Règle :
 * - tout pointage d'un jour passé est clôturé ;
 * - un pointage du jour courant l'est si l'heure courante ≥ heure_cloture_auto.
 */
export function doitFermerAuto({
  arrivee,
  now,
  dateIso,
}: {
  arrivee: Date;
  now: Date;
  dateIso: string;
}): boolean {
  const todayIso = getKinshasaDateIso(now);
  if (dateIso < todayIso) return true; // jour passé
  if (dateIso === todayIso) {
    return now >= getKinshasaDateTime(todayIso, HEURE_CLOTURE_AUTO);
  }
  return false; // jour futur : on ne touche pas
}

/**
 * Calcule l'heure de départ automatique pour un pointage.
 * Pure (aucune base) : testable sans base distante.
 *
 * Règle :
 * - départ = heure_depart_auto (19:30) du jour d'arrivée ;
 * - si l'arrivée est postérieure à 19:30, départ = arrivée.
 */
export function departAutoPour({
  arrivee,
  dateIso,
}: {
  arrivee: Date;
  dateIso: string;
}): Date {
  const departRef = getKinshasaDateTime(dateIso, HEURE_DEPART_AUTO);
  return arrivee > departRef ? arrivee : departRef;
}

