/**
 * Schéma canonique métier (source unique pour drizzle-kit).
 *
 * Les tables sont déclarées dans des fichiers dédiés par domaine et
 * ré-exportées ici. `app/db/schema/index.ts` ré-exporte ce fichier pour que
 * drizzle-kit voie l'ensemble du schéma.
 */
export * from "./notifications";
export * from "./jetons";
export * from "./formations";
