import { getKinshasaDateTime, getScheduledClosingTime, parseTimeOfDay } from "./time";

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
