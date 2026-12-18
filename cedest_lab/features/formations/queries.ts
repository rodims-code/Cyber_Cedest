/**
 * Requêtes du catalogue formations (Phase 1).
 * Lecture côté serveur uniquement.
 */
import { asc, desc, eq, ilike, or, sql } from "drizzle-orm";

import { db } from "@/app/db";
import { formations } from "@/app/db/schema";
import type { Formation, NewFormation } from "@/app/db/schema";

export type FormationRow = Formation & {
  programmeList: string[];
};

/**
 * Liste les formations publiées, triées par ordre puis titre.
 * Utilisée par la page publique (avec fallback sur formations-data.ts).
 */
export async function getFormationsPubliees(): Promise<FormationRow[]> {
  const rows = await db
    .select()
    .from(formations)
    .where(eq(formations.publiee, true))
    .orderBy(asc(formations.ordre), asc(formations.titre));

  return rows.map((row) => ({
    ...row,
    programmeList: parseProgramme(row.programme),
  }));
}

/**
 * Liste toutes les formations (gestion gérant), triées par ordre.
 */
export async function getAllFormations(): Promise<FormationRow[]> {
  const rows = await db
    .select()
    .from(formations)
    .orderBy(asc(formations.ordre), asc(formations.titre));

  return rows.map((row) => ({
    ...row,
    programmeList: parseProgramme(row.programme),
  }));
}

/**
 * Récupère une formation par son slug.
 */
export async function getFormationBySlug(slug: string): Promise<FormationRow | null> {
  const [row] = await db
    .select()
    .from(formations)
    .where(eq(formations.slug, slug))
    .limit(1);

  if (!row) return null;
  return { ...row, programmeList: parseProgramme(row.programme) };
}

/**
 * Récupère une formation par son id.
 */
export async function getFormationById(id: number): Promise<Formation | null> {
  const [row] = await db
    .select()
    .from(formations)
    .where(eq(formations.id, id))
    .limit(1);
  return row ?? null;
}

/**
 * Recherche de formations (gestion) par titre ou catégorie.
 */
export async function searchFormations(q: string): Promise<FormationRow[]> {
  const like = `%${q}%`;
  const rows = await db
    .select()
    .from(formations)
    .where(
      or(ilike(formations.titre, like), ilike(formations.categorie, like))
    )
    .orderBy(asc(formations.ordre), asc(formations.titre));

  return rows.map((row) => ({
    ...row,
    programmeList: parseProgramme(row.programme),
  }));
}

function parseProgramme(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed.filter((item) => typeof item === "string");
    }
  } catch {
    // ignore
  }
  return [];
}

export type { NewFormation };
