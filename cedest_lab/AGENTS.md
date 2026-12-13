<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->


## Projet : cedest-lab (Cyber Cedest, Kinshasa, RDC)

Site vitrine public + dashboard interne. Deux sites physiques : KIMIALA et SHELL.
Référence métier : `README.md` (rôles, permissions, conventions). Le code existant l'emporte pour la structure des dossiers, les URLs et les noms ; le README l'emporte pour les règles métier.

### Stack
Next.js (App Router, TypeScript), shadcn/ui + Tailwind, Better Auth (plugin `admin`), Drizzle ORM + drizzle-kit, PostgreSQL (Neon en production, Docker en local), Zod, React Hook Form, `sonner`. Déploiement : Vercel.

### Commandes
- Gestionnaire de paquets : **pnpm uniquement**. Jamais `npm` ni `yarn`. Aucun `package-lock.json`. Ne touche jamais à `.pnpm-store`.
- Vérifier : `pnpm exec tsc --noEmit`, `pnpm build`, tests (voir les scripts de `package.json`).
- Base : `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:seed` (voir `package.json`).

### Règles permanentes
1. **Neon (production) : ne l'atteins jamais.** Avant toute commande qui touche la base, vérifie l'hôte de `DATABASE_URL` sans afficher le mot de passe. S'il contient `neon.tech`, n'exécute rien. Génère les migrations, mets le SQL dans ton rapport, et c'est l'humain qui les applique sur Neon.
2. **Ne supprime, ne déplace et ne renomme aucun fichier existant** sans accord. N'édite jamais une migration déjà créée. Ne supprime jamais de données.
3. Modifications minimales : pas de refactoring ni de reformatage hors périmètre, pas de réécriture complète d'un fichier pour quelques lignes.
4. Aucune nouvelle dépendance sans accord. Composants shadcn : `pnpm dlx shadcn@latest add <nom>`.
5. Ne modifie pas sans accord : `.env`, `tsconfig.json`, `next.config.ts`, `components.json`.
6. Ne fais jamais `git commit`, `checkout`, `restore`, `stash` ni `clean`. L'humain commite.
7. Ne devine pas. Distingue « vérifié » de « NON VÉRIFIÉ ».

### Conventions
- Textes de l'interface en **français**, apostrophe typographique ’.
- Rôles : `gerant`, `operateur`, `technicien` (et `eleve` pour les étudiants, quand il existe). **Toute vérification de rôle se fait côté serveur** (`requireRole`, `lib/permissions.ts`). Masquer un bouton ne suffit jamais.
- Dates et heures : stockées en UTC, affichées en `Africa/Kinshasa`, via `lib/time.ts` uniquement. Jamais l'heure du client.
- Montants : **entiers** (centimes pour l'USD, francs pour le CDF), devise toujours explicite, totaux jamais mélangés entre devises.
- Heures, paies, caisse : on ne supprime pas, on annule ou on corrige avec auteur, date et motif.
- Pages publiques légères (connexion lente à Kinshasa) : composants serveur par défaut, pas d'image lourde.
- Réutilise l'existant avant de créer : `lib/permissions.ts`, `lib/session.ts`, `lib/time.ts`, `lib/format.ts`, `lib/ip-hash.ts`, `features/notifications/`, `lib/whatsapp.ts`.

### Structure (à vérifier, ne pas supposer)
Le projet a des dossiers `app/` et `src/` côte à côte (par exemple `app/db/schema` et `src/features`). Lis `drizzle.config.ts` et `tsconfig.json` pour savoir lequel est utilisé pour quoi, et note toute incohérence dans ton rapport sans la corriger.