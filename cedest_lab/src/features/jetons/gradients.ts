/**
 * Dégradés prédéfinis pour les jetons de charge.
 *
 * Chaque dégradé définit `from` et `to` (couleurs Tailwind arbitraires ou
 * noms de classes) ainsi qu'une `texte` (couleur lisible sur le dégradé)
 * pour le numéro et le texte principal du jeton.
 *
 * L'id est stocké en base (colonne `jeton_lots.gradient`) et doit rester
 * stable : ne jamais renommer un id déjà utilisé.
 */
export type Gradient = {
  id: string;
  nom: string;
  from: string;
  to: string;
  /** Couleur de texte contrastante sur le dégradé. */
  texte: string;
};

export const JETON_GRADIENTS: Gradient[] = [
  {
    id: "ambre",
    nom: "Ambre",
    from: "#FFC32B",
    to: "#FFF1CF",
    texte: "#7c3f00", // brun sombre pour contraste sur jaune clair
  },
  {
    id: "ocean",
    nom: "Océan",
    from: "#38BDF8",
    to: "#E0F2FE",
    texte: "#0c4a6e",
  },
  {
    id: "foret",
    nom: "Forêt",
    from: "#4ADE80",
    to: "#DCFCE7",
    texte: "#14532d",
  },
  {
    id: "rose",
    nom: "Rose",
    from: "#F472B6",
    to: "#FCE7F3",
    texte: "#881337",
  },
  {
    id: "violet",
    nom: "Violet",
    from: "#A78BFA",
    to: "#EDE9FE",
    texte: "#4c1d95",
  },
  {
    id: "coucher",
    nom: "Coucher de soleil",
    from: "#FB923C",
    to: "#FDE68A",
    texte: "#7c2d12",
  },
  {
    id: "menthe",
    nom: "Menthe",
    from: "#2DD4BF",
    to: "#CCFBF1",
    texte: "#115e59",
  },
  {
    id: "ardoise",
    nom: "Ardoise",
    from: "#94A3B8",
    to: "#F1F5F9",
    texte: "#334155",
  },
  {
    id: "cerise",
    nom: "Cerise",
    from: "#F87171",
    to: "#FEE2E2",
    texte: "#991b1b",
  },
  {
    id: "ciel",
    nom: "Ciel",
    from: "#60A5FA",
    to: "#DBEAFE",
    texte: "#1d4ed8",
  },
  {
    id: "lavande",
    nom: "Lavande",
    from: "#C084FC",
    to: "#F3E8FF",
    texte: "#5b21b6",
  },
  {
    id: "citron",
    nom: "Citron",
    from: "#FACC15",
    to: "#FEF9C3",
    texte: "#713f12",
  },
];

/** Dégradé par défaut utilisé quand aucun n'est précisé. */
export const GRADIENT_PAR_DEFAUT = "ambre";

/** Nombre de jetons par planche A4 (3 colonnes × 6 lignes). */
export const JETONS_PAR_PLANCHE = 18;

/** Nombre de colonnes de la grille d'impression. */
export const JETONS_PAR_COLONNE = 3;

/** Nombre de lignes de la grille d'impression. */
export const JETONS_PAR_LIGNE = 6;

/**
 * Résout un dégradé par son id. Retourne le défaut si introuvable.
 */
export function gradientParId(id: string): Gradient {
  return (
    JETON_GRADIENTS.find((g) => g.id === id) ?? JETON_GRADIENTS[0]
  );
}

/**
 * Détermine si le mode « alterner » est activé pour une valeur de gradient.
 * Exemple de valeur stockée : "alterne:ambre,ocean,foret".
 */
export function estModeAlterne(gradient: string): boolean {
  return gradient.startsWith("alterne:");
}

/**
 * Extrait la liste des ids de dégradés d'une valeur mode alterner.
 * Retourne [] si ce n'est pas un mode alterner.
 */
export function idsModeAlterne(gradient: string): string[] {
  if (!estModeAlterne(gradient)) return [];
  return gradient
    .slice("alterne:".length)
    .split(",")
    .filter(Boolean);
}

/**
 * Construit la valeur stockée pour un mode alterner à partir d'une liste
 * d'ids de dégradés.
 */
export function valeurModeAlterne(ids: string[]): string {
  return `alterne:${ids.join(",")}`;
}

/**
 * Retourne le dégradé à utiliser pour un rang donné dans un lot.
 * - Gradient simple : toujours le même.
 * - Mode alterner : tourne sur la liste fournie.
 */
export function gradientPourRang(
  gradientLot: string,
  rangZeroIndexe: number
): Gradient {
  if (estModeAlterne(gradientLot)) {
    const ids = idsModeAlterne(gradientLot);
    if (ids.length === 0) return gradientParId(GRADIENT_PAR_DEFAUT);
    return gradientParId(ids[rangZeroIndexe % ids.length]);
  }
  return gradientParId(gradientLot);
}
