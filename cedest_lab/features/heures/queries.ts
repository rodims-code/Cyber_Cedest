import { and, eq, gte, isNotNull, lte } from "drizzle-orm";

import { db } from "@/app/db";
import { pointages, shifts, sites, user } from "@/app/db/schema";
import {
  getActiveSiteById,
} from "@/features/sites/queries";
import { ALL_SITES_LABEL } from "@/lib/site-constants";
import {
  diffHeures,
  getKinshasaMonthEndIso,
  getKinshasaMonthStartIso,
  getKinshasaWeekStartIso,
  getWorkWeekDays,
} from "@/lib/time";

export type HeuresEntry = {
  id: string;
  site: string;
  employe: string;
  fonction: string;
  heuresSemaine: number;
  heuresMois: number;
};

export type HeuresSemaine = {
  siteId: string | null;
  siteNom: string;
  isAll: boolean;
  entries: HeuresEntry[];
  totalSemaine: number;
  totalMois: number;
};

type ApprovedPointage = {
  userId: string;
  employe: string;
  role: string;
  siteId: string;
  site: string;
  fonction: "operateur" | "appui" | null;
  arrivee: Date;
  depart: Date;
};

async function getApprovedPointages(
  start: string,
  end: string,
  siteId: string | null
): Promise<ApprovedPointage[]> {
  const rows = await db
    .select({
      userId: pointages.userId,
      employe: user.name,
      role: user.role,
      siteId: sites.id,
      site: sites.nom,
      fonction: shifts.fonction,
      arrivee: pointages.arrivee,
      depart: pointages.depart,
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
        gte(pointages.jour, start),
        lte(pointages.jour, end),
        isNotNull(pointages.depart),
        isNotNull(pointages.valideLe),
        eq(pointages.aVerifier, false),
        eq(pointages.doublon, false),
        eq(sites.actif, true),
        siteId ? eq(pointages.siteId, siteId) : undefined
      )
    );

  return rows.flatMap((row) =>
    row.depart
      ? [{
          ...row,
          role: String(row.role),
          depart: row.depart,
        }]
      : []
  );
}

function fallbackFonction(role: string): string {
  if (role === "technicien") return "Technicien";
  if (role === "gerant") return "Gérant";
  return "Opérateur";
}

function buildEntries(
  weekRows: ApprovedPointage[],
  monthRows: ApprovedPointage[]
): HeuresEntry[] {
  const grouped = new Map<string, HeuresEntry>();

  for (const [rows, period] of [
    [weekRows, "week"],
    [monthRows, "month"],
  ] as const) {
    for (const row of rows) {
      const id = `${row.userId}:${row.siteId}`;
      const current = grouped.get(id) ?? {
        id,
        site: row.site,
        employe: row.employe,
        fonction: row.fonction === "appui" ? "Appui" : fallbackFonction(row.role),
        heuresSemaine: 0,
        heuresMois: 0,
      };
      if (period === "week") {
        current.heuresSemaine += diffHeures(row.arrivee, row.depart);
      } else {
        current.heuresMois += diffHeures(row.arrivee, row.depart);
      }
      grouped.set(id, current);
    }
  }

  return [...grouped.values()];
}

/**
 * Récupère uniquement les heures clôturées et validées par le gérant.
 * `siteId === null` correspond à la vue cumulée du gérant.
 */
export async function getHeuresSemaine(
  siteId: string | null
): Promise<HeuresSemaine> {
  const site = siteId ? await getActiveSiteById(siteId) : null;
  if (siteId && !site) {
    return {
      siteId,
      siteNom: "Site indisponible",
      isAll: false,
      entries: [],
      totalSemaine: 0,
      totalMois: 0,
    };
  }

  const weekDays = getWorkWeekDays(getKinshasaWeekStartIso());
  const [weekRows, monthRows] = await Promise.all([
    getApprovedPointages(weekDays[0], weekDays[weekDays.length - 1], siteId),
    getApprovedPointages(
      getKinshasaMonthStartIso(),
      getKinshasaMonthEndIso(),
      siteId
    ),
  ]);
  const entries = buildEntries(weekRows, monthRows);

  return {
    siteId: site?.id ?? null,
    siteNom: site?.nom ?? ALL_SITES_LABEL,
    isAll: siteId === null,
    entries,
    totalSemaine: entries.reduce((sum, entry) => sum + entry.heuresSemaine, 0),
    totalMois: entries.reduce((sum, entry) => sum + entry.heuresMois, 0),
  };
}
