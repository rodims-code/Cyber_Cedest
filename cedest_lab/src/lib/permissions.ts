export type Role =
  | "gerant"
  | "operateur"
  | "technicien"
  | "eleve";
export type LeadType = "formation" | "wifi" | "solaire" | "contact";

const domains: Record<Exclude<Role, "gerant" | "eleve">, LeadType[]> = {
  operateur: ["contact"],
  technicien: ["wifi", "solaire"],
};

/**
 * Pages protégées de l'application. Cette matrice est la seule source de
 * vérité pour l'affichage des liens de navigation. Les pages et Server Actions
 * revérifient toujours le rôle côté serveur avec `requireRole()`.
 *
 * Le rôle `eleve` n'a accès à aucune zone du personnel (pas d'entrée ici).
 * Le gérant peut accéder à l'espace élève (supervision).
 */
export type PageKey =
  | "dashboard"
  | "mon-espace"
  | "demandes"
  | "utilisateurs"
  | "planning"
  | "pointage"
  | "caisse"
  | "paie"
  | "formations"
  | "encaissement"
  | "parametres"
  | "jetons";

const PAGE_ACCESS: Record<Exclude<Role, "eleve">, readonly PageKey[]> = {
  gerant: [
    "dashboard",
    "mon-espace",
    "demandes",
    "utilisateurs",
    "planning",
    "pointage",
    "caisse",
    "paie",
    "formations",
    "encaissement",
    "parametres",
    "jetons",
  ],
  operateur: ["dashboard", "mon-espace", "demandes", "pointage", "caisse", "jetons", "encaissement"],
  technicien: ["dashboard", "mon-espace", "demandes", "pointage", "encaissement"],
};

export function isRole(value: unknown): value is Role {
  return (
    value === "gerant" ||
    value === "operateur" ||
    value === "technicien" ||
    value === "eleve"
  );
}

export function isPersonnel(role: Role): boolean {
  return role === "gerant" || role === "operateur" || role === "technicien";
}

export function canAccessPage(role: Role, page: PageKey): boolean {
  if (role === "eleve") return false;
  return PAGE_ACCESS[role].includes(page);
}

/** Le gérant est le seul à pouvoir gérer les sites. */
export function canManageSites(role: Role): boolean {
  return role === "gerant";
}

/** Le gérant prépare le planning ; les autres le consultent dans Mon espace. */
export function canGeneratePlanning(role: Role): boolean {
  return role === "gerant";
}

/** Seul le gérant consulte le pointage de toute l'équipe. */
export function canViewTeamPointage(role: Role): boolean {
  return role === "gerant";
}

/** Tous les rôles internes peuvent pointer leur propre journée. */
export function canPunch(role: Role): boolean {
  return role === "gerant" || role === "operateur" || role === "technicien";
}

export function canAccessLead(role: Role, type: LeadType) {
  if (role === "eleve") return false;
  return role === "gerant" || domains[role].includes(type);
}

export function allowedLeadTypes(role: Role): LeadType[] | null {
  if (role === "eleve") return [];
  return role === "gerant" ? null : domains[role];
}

/** Le gérant et l'opérateur peuvent lire la caisse ; le technicien non. */
export function canReadCaisse(role: Role): boolean {
  if (role === "eleve") return false;
  return role === "gerant" || role === "operateur";
}

/** Le gérant et l'opérateur peuvent écrire en caisse ; le technicien non. */
export function canWriteCaisse(role: Role): boolean {
  if (role === "eleve") return false;
  return role === "gerant" || role === "operateur";
}

/**
 * L'opérateur ne peut annuler que ses propres lignes du jour.
 * Le gérant peut annuler toute ligne.
 * Le technicien ne peut rien annuler.
 */
export function canCancelCaisse(
  role: Role,
  actorId: string,
  entrySaisiPar: string,
  entryDate: string,
  todayIso: string
): boolean {
  if (role === "eleve") return false;
  if (role === "gerant") return true;
  if (role === "operateur") {
    return actorId === entrySaisiPar && entryDate === todayIso;
  }
  return false;
}

/** Le gérant et l'opérateur peuvent gérer les jetons de charge ; le technicien non. */
export function canManageJetons(role: Role): boolean {
  if (role === "eleve") return false;
  return role === "gerant" || role === "operateur";
}

/** Seul le gérant peut créer et modifier des formations (formations:*). */
export function canManageFormations(role: Role): boolean {
  if (role === "eleve") return false;
  return role === "gerant";
}

/** Les trois rôles du personnel peuvent encaisser une formation (formations:encaisser). */
export function canEncaisserFormation(role: Role): boolean {
  if (role === "eleve") return false;
  return (
    role === "gerant" || role === "operateur" || role === "technicien"
  );
}

/** Seul le gérant peut annuler un paiement de formation. */
export function canAnnulerPaiementFormation(role: Role): boolean {
  return role === "gerant";
}

/** Le rôle eleve ne peut accéder qu'à son propre espace (eleve:own). */
export function canAccessOwnEleve(role: Role): boolean {
  return role === "eleve" || role === "gerant";
}
