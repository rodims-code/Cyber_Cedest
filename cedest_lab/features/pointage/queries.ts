import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  isNotNull,
  isNull,
  lte,
  or,
} from "drizzle-orm";

import { db } from "@/app/db";
import { pointages, shifts, sites, user } from "@/app/db/schema";
import { getActiveSiteById } from "@/features/sites/queries";
import { getCurrentSite } from "@/lib/current-site";
import { ALL_SITES_LABEL } from "@/lib/site-constants";
import type { Role } from "@/lib/permissions";
import {
  diffHeures,
  formatDateLongueIso,
  getKinshasaDateTime,
  formatHeureKinshasa,
  getKinshasaDateIso,
  getKinshasaMonthEndIso,
  getKinshasaMonthStartIso,
  getWorkWeekDays,
} from "@/lib/time";

export type PointageStatut = "present" | "retard" | "absent";

export type PointageEntry = {
  id: string;
  site: string;
  employe: string;
  fonction: string;
  arrivee: string | null;
  depart: string | null;
  statut: PointageStatut;
  heures: number;
  aVerifier: boolean;
  departAuto: boolean;
  doublon: boolean;
  valide: boolean;
};

export type PointageJour = {
  siteId: string | null;
  siteNom: string;
  isAll: boolean;
  dateKinshasa: string;
  entries: PointageEntry[];
  totals: {
    presents: number;
    retards: number;
    absents: number;
    heures: number;
  };
};

export type OpenPointage = {
  id: number;
  siteId: string;
  siteNom: string;
  date: string;
  arriveeIso: string;
  arriveeLabel: string;
};

export type MyPointage = {
  id: number;
  date: string;
  siteNom: string;
  arriveeLabel: string;
  departLabel: string | null;
  heures: number;
  enCours: boolean;
  aVerifier: boolean;
  departAuto: boolean;
  doublon: boolean;
  autoVu: boolean;
};

export type MyPointageHours = {
  date: string;
  heures: number;
  enCours: boolean;
};

export type PointageToReview = {
  id: number;
  date: string;
  siteId: string;
  siteNom: string;
  employe: string;
  arriveeIso: string;
  departIso: string | null;
  departAuto: boolean;
  autoVu: boolean;
  doublon: boolean;
  motifCorrection: string | null;
};

const fonctionLabels = {
  operateur: "Opérateur",
  appui: "Appui",
} as const;

/**
 * Pointage ouvert d'un employé (départ non pointé), s'il existe.
 * L'index partiel `pointages_user_open_unique` garantit l'unicité en base.
 */
export async function getOpenPointageForUser(
  userId: string
): Promise<OpenPointage | null> {
  const rows = await db
    .select({
      id: pointages.id,
      siteId: pointages.siteId,
      siteNom: sites.nom,
      date: pointages.jour,
      arrivee: pointages.arrivee,
    })
    .from(pointages)
    .innerJoin(sites, eq(pointages.siteId, sites.id))
    .where(
      and(
        eq(pointages.userId, userId),
        eq(pointages.statut, "en_cours"),
        isNull(pointages.depart)
      )
    )
    .orderBy(desc(pointages.arrivee))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  return {
    id: row.id,
    siteId: row.siteId,
    siteNom: row.siteNom,
    date: row.date,
    arriveeIso: row.arrivee.toISOString(),
    arriveeLabel: formatHeureKinshasa(row.arrivee),
  };
}

/** Pointages récents d'un employé. Aucun accès à ceux des autres. */
export async function getMyPointages(
  userId: string,
  limit = 20
): Promise<MyPointage[]> {
  const rows = await db
    .select({
      id: pointages.id,
      date: pointages.jour,
      siteNom: sites.nom,
      arrivee: pointages.arrivee,
      depart: pointages.depart,
      statut: pointages.statut,
      aVerifier: pointages.aVerifier,
      departAuto: pointages.departAuto,
      autoVu: pointages.autoVu,
      valideLe: pointages.valideLe,
      doublon: pointages.doublon,
    })
    .from(pointages)
    .innerJoin(sites, eq(pointages.siteId, sites.id))
    .where(eq(pointages.userId, userId))
    .orderBy(desc(pointages.arrivee))
    .limit(limit);

  return rows.map((row) => {
    const valide =
      row.depart !== null &&
      row.valideLe !== null &&
      !row.aVerifier &&
      !row.doublon;
    return {
      id: row.id,
      date: row.date,
      siteNom: row.siteNom,
      arriveeLabel: formatHeureKinshasa(row.arrivee),
      departLabel: row.depart ? formatHeureKinshasa(row.depart) : null,
      heures: valide && row.depart ? diffHeures(row.arrivee, row.depart) : 0,
      enCours: row.statut === "en_cours" && row.depart === null,
      aVerifier: row.aVerifier,
      departAuto: row.departAuto,
      doublon: row.doublon,
      autoVu: row.autoVu,
    };
  });
}

async function getMyPointageHoursBetween(
  userId: string,
  startIso: string,
  endIso: string
): Promise<MyPointageHours[]> {
  const rows = await db
    .select({
      date: pointages.jour,
      arrivee: pointages.arrivee,
      depart: pointages.depart,
      aVerifier: pointages.aVerifier,
      doublon: pointages.doublon,
      valideLe: pointages.valideLe,
    })
    .from(pointages)
    .where(
      and(
        eq(pointages.userId, userId),
        gte(pointages.jour, startIso),
        lte(pointages.jour, endIso),
        isNotNull(pointages.depart),
        isNotNull(pointages.valideLe),
        eq(pointages.aVerifier, false),
        eq(pointages.doublon, false)
      )
    );

  return rows.flatMap((row) => {
    if (!row.depart || !row.valideLe || row.aVerifier || row.doublon) return [];
    return [{
      date: row.date,
      heures: diffHeures(row.arrivee, row.depart),
      enCours: false,
    }];
  });
}

/**
 * Heures personnelles validées par le gérant, semaine et mois.
 */
export async function getMyHoursSummary(
  userId: string,
  weekStart: string
): Promise<{
  weekByDate: Map<string, number>;
  weekHours: number;
  monthHours: number;
}> {
  const weekDays = getWorkWeekDays(weekStart);
  const monthStart = getKinshasaMonthStartIso();
  const monthEnd = getKinshasaMonthEndIso();

  const [weekRows, monthRows] = await Promise.all([
    getMyPointageHoursBetween(userId, weekDays[0], weekDays[weekDays.length - 1]),
    getMyPointageHoursBetween(userId, monthStart, monthEnd),
  ]);

  const weekByDate = new Map<string, number>();
  for (const row of weekRows) {
    weekByDate.set(row.date, (weekByDate.get(row.date) ?? 0) + row.heures);
  }

  return {
    weekByDate,
    weekHours: weekRows.reduce((total, row) => total + row.heures, 0),
    monthHours: monthRows.reduce((total, row) => total + row.heures, 0),
  };
}

/**
 * Pointages du jour pour un site, ou pour tous les sites actifs.
 *
 * Les employés planifiés aujourd'hui mais sans pointage sont ajoutés en
 * « absent ». Les arrivées postérieures à l'ouverture du site sont en retard.
 */
export async function getPointagesDuJour(
  siteId: string | null
): Promise<PointageJour> {
  const todayIso = getKinshasaDateIso();
  const site = siteId ? await getActiveSiteById(siteId) : null;

  const [pointageRows, shiftRows] = await Promise.all([
    db
      .select({
        id: pointages.id,
        userId: pointages.userId,
        siteNom: sites.nom,
        employe: user.name,
        fonction: shifts.fonction,
        arrivee: pointages.arrivee,
        depart: pointages.depart,
        aVerifier: pointages.aVerifier,
        departAuto: pointages.departAuto,
        autoVu: pointages.autoVu,
        valideLe: pointages.valideLe,
        doublon: pointages.doublon,
        heureOuverture: sites.heureOuverture,
      })
      .from(pointages)
      .innerJoin(user, eq(pointages.userId, user.id))
      .innerJoin(sites, eq(pointages.siteId, sites.id))
      .leftJoin(
        shifts,
        and(
          eq(shifts.userId, pointages.userId),
          eq(shifts.date, pointages.jour)
        )
      )
      .where(
        and(
          eq(pointages.jour, todayIso),
          eq(sites.actif, true),
          siteId ? eq(pointages.siteId, siteId) : undefined
        )
      )
      .orderBy(asc(pointages.arrivee)),
    db
      .select({
        id: shifts.id,
        userId: shifts.userId,
        siteNom: sites.nom,
        employe: user.name,
        fonction: shifts.fonction,
      })
      .from(shifts)
      .innerJoin(user, eq(shifts.userId, user.id))
      .innerJoin(sites, eq(shifts.siteId, sites.id))
      .where(
        and(
          eq(shifts.date, todayIso),
          eq(sites.actif, true),
          or(eq(user.banned, false), isNull(user.banned)),
          siteId ? eq(shifts.siteId, siteId) : undefined
        )
      )
      .orderBy(asc(sites.nom), asc(user.name)),
  ]);

  const pointageUserIds = new Set(
    pointageRows.map((row) => row.userId)
  );

  const entries: PointageEntry[] = pointageRows.map((row) => {
    const valide =
      row.depart !== null &&
      row.valideLe !== null &&
      !row.aVerifier &&
      !row.doublon;
    return {
      id: String(row.id),
      site: row.siteNom,
      employe: row.employe,
      fonction: row.fonction ? fonctionLabels[row.fonction] : "—",
      arrivee: formatHeureKinshasa(row.arrivee),
      depart: row.depart ? formatHeureKinshasa(row.depart) : null,
      statut:
        row.heureOuverture &&
        row.arrivee > getKinshasaDateTime(todayIso, row.heureOuverture)
          ? "retard"
          : "present",
      heures: valide && row.depart ? diffHeures(row.arrivee, row.depart) : 0,
      aVerifier: row.aVerifier,
      departAuto: row.departAuto,
      autoVu: row.autoVu,
      doublon: row.doublon,
      valide,
    };
  });

  for (const shift of shiftRows) {
    if (pointageUserIds.has(shift.userId)) continue;
    entries.push({
      id: `absent-${shift.id}`,
      site: shift.siteNom,
      employe: shift.employe,
      fonction: fonctionLabels[shift.fonction],
      arrivee: null,
      depart: null,
      statut: "absent",
      heures: 0,
      aVerifier: false,
      departAuto: false,
      doublon: false,
      valide: false,
    });
  }

  entries.sort((left, right) => {
    if (left.statut !== right.statut) {
      return left.statut === "present" ? -1 : 1;
    }
    return left.employe.localeCompare(right.employe, "fr");
  });

  const presents = entries.filter((entry) => entry.statut === "present").length;
  const retards = entries.filter((entry) => entry.statut === "retard").length;
  const absents = entries.filter((entry) => entry.statut === "absent").length;
  const heures = entries.reduce((total, entry) => total + entry.heures, 0);

  return {
    siteId: site?.id ?? null,
    siteNom: site ? site.nom : ALL_SITES_LABEL,
    isAll: siteId === null,
    dateKinshasa: formatDateLongueIso(todayIso),
    entries,
    totals: {
      presents,
      retards,
      absents,
      heures,
    },
  };
}

export async function getPointagesToReview(
  limit = 100
): Promise<PointageToReview[]> {
  const rows = await db
    .select({
      id: pointages.id,
      date: pointages.jour,
      siteId: pointages.siteId,
      siteNom: sites.nom,
      employe: user.name,
      arrivee: pointages.arrivee,
      depart: pointages.depart,
      departAuto: pointages.departAuto,
      autoVu: pointages.autoVu,
      doublon: pointages.doublon,
      motifCorrection: pointages.motifCorrection,
    })
    .from(pointages)
    .innerJoin(user, eq(pointages.userId, user.id))
    .innerJoin(sites, eq(pointages.siteId, sites.id))
    .where(and(eq(pointages.aVerifier, true), isNull(pointages.valideLe)))
    .orderBy(asc(pointages.jour), asc(pointages.arrivee))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    date: row.date,
    siteId: row.siteId,
    siteNom: row.siteNom,
    employe: row.employe,
    arriveeIso: row.arrivee.toISOString(),
    departIso: row.depart?.toISOString() ?? null,
    departAuto: row.departAuto,
    autoVu: row.autoVu,
    doublon: row.doublon,
    motifCorrection: row.motifCorrection,
  }));
}

export async function getPointageValidationCount(): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(pointages)
    .where(and(eq(pointages.aVerifier, true), isNull(pointages.valideLe)));
  return row?.total ?? 0;
}

export async function getMyPointageValidationCount(
  userId: string
): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(pointages)
    .where(
      and(
        eq(pointages.userId, userId),
        eq(pointages.aVerifier, true),
        isNull(pointages.valideLe)
      )
    );
  return row?.total ?? 0;
}

/** Totaux légers pour la carte « Pointages du jour » du tableau de bord. */
export async function getPointageStatsDuJour(siteId: string | null): Promise<{
  presents: number;
  retards: number;
  absents: number;
}> {
  const data = await getPointagesDuJour(siteId);
  return {
    presents: data.totals.presents,
    retards: data.totals.retards,
    absents: data.totals.absents,
  };
}

export type PunchBlockedReason =
  | "gerant_all"
  | "aucun_poste"
  | "site_indisponible";

export type PunchContextData = {
  openPointage: OpenPointage | null;
  /** Site du poste d'aujourd'hui (autres rôles), ou null pour le gérant. */
  todaySite: { siteId: string; siteNom: string } | null;
  /** Raison de blocage de l'arrivée, ou null si l'arrivée est possible. */
  blockedReason: PunchBlockedReason | null;
};

/**
 * Tout ce dont la carte « Pointage » a besoin pour un utilisateur :
 * pointage ouvert et raison de blocage éventuelle, résolus côté serveur
 * (planning du jour pour les non-gérants, site choisi pour le gérant).
 */
export async function getPunchContextForUser(
  userId: string,
  role: Role
): Promise<PunchContextData> {
  const [openPointage, resolved] = await Promise.all([
    getOpenPointageForUser(userId),
    getCurrentSite(),
  ]);

  if (role === "gerant") {
    return {
      openPointage,
      todaySite: null,
      blockedReason: resolved.isAll ? "gerant_all" : null,
    };
  }

  if (resolved.id) {
    return {
      openPointage,
      todaySite: { siteId: resolved.id, siteNom: resolved.nom },
      blockedReason: null,
    };
  }

  return {
    openPointage,
    todaySite: null,
    blockedReason:
      resolved.reason === "site_indisponible"
        ? "site_indisponible"
        : "aucun_poste",
  };
}
