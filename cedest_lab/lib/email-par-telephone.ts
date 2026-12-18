/**
 * Fonctions pures : e-mail technique dérivé du numéro de téléphone RDC.
 * L'e-mail technique n'est JAMAIS affiché à l'étudiant.
 */
const DOMAINE_ELEVE = "@eleve.cybercedest.invalid";

/**
 * Convertit un numéro normalisé `243XXXXXXXXX` en e-mail technique.
 * Retourne null si le numéro n'est pas au format attendu.
 */
export function emailDepuisTelephone(telephone: string): string | null {
  const digits = telephone.replace(/\D/g, "");
  if (!/^243\d{9}$/.test(digits)) return null;
  return `${digits}${DOMAINE_ELEVE}`;
}

/**
 * Extrait le numéro de téléphone depuis un e-mail technique.
 * Retourne null si l'e-mail n'est pas un e-mail élève technique.
 */
export function telephoneDepuisEmail(email: string): string | null {
  if (!email.endsWith(DOMAINE_ELEVE)) return null;
  const digits = email.slice(0, -DOMAINE_ELEVE.length);
  return /^243\d{9}$/.test(digits) ? digits : null;
}
