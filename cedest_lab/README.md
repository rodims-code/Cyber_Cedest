# Cyber Cedest Lab

Application interne de Cyber Cedest à Kinshasa, construite avec Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Better Auth et Drizzle.

## Démarrage

```bash
npm run dev
```

L’application est disponible sur `http://localhost:3000`.

## Authentification et rôles

L’authentification utilise Better Auth avec le plugin `admin`. Le rôle de l’utilisateur connecté est disponible dans `session.user.role`.

Les rôles applicatifs sont :

| Rôle | Pages accessibles depuis la sidebar |
| --- | --- |
| `gerant` | Mon espace, Demandes, Planning, Pointage, Caisse, Paie, Utilisateurs, Formations, Jetons |
| `operateur` | Mon espace, Demandes, Pointage, Caisse, Jetons |
| `technicien` | Mon espace, Demandes, Pointage |
| `formateur` | Mon espace, Sessions de formation, Inscrits |
| `eleve` | Tableau de bord uniquement (pages à définir) |

Tous les rôles, à l’exception de l’élève dont le menu reste volontairement minimal, disposent de **Mon espace** pour leurs informations personnelles : planning, heures et paie.

Après connexion, l’utilisateur est envoyé vers `/dashboard/<role>`.

## Dashboards

Les dashboards sont organisés par rôle dans `app/dashboard/<role>/` :

```text
app/dashboard/
├── eleve/
├── formateur/
├── gerant/
├── operateur/
└── technicien/
```

La configuration centralisée des menus est dans `components/app-sidebar.tsx` :

- `baseItems` contient les liens communs ;
- `roleBasedItems` contient les liens propres à chaque rôle ;
- `authClient.useSession()` récupère la session côté client ;
- sans session valide, la sidebar redirige vers `/login`.

Les pages liées dans la sidebar sont actuellement des pages minimales lorsqu’aucune interface métier n’existe encore.

## Sécurité des accès

Masquer un lien dans la sidebar ne constitue pas une protection. Les pages et Server Actions doivent vérifier le rôle côté serveur avec `requireRole()` depuis `lib/session.ts` et les règles de `lib/permissions.ts`.

À ce stade, les dashboards par rôle n’ont pas encore de `layout.tsx` dédié qui appelle `requireRole()`. Cette vérification doit être ajoutée avant de considérer les routes comme protégées.

## Jetons de charge (générateur de jetons)

Le générateur de jetons de charge permet aux clients (ex. « SHOP FAVEUR ») qui vendent de la charge téléphonique d’éditer des jetons numérotés en un clic, à la manière des tickets de connexion MikroTik.

### Fonctionnalités
- **Fiche client** : nom affiché, sous-titre (défaut `CHARGE TELEPHONE & POWER`), téléphone optionnel, tarifs courant/groupe, devise des tarifs, montant et devise de la pénalité de perte, dégradé par défaut. Créée et modifiée depuis le formulaire de génération, puis réutilisable par sélection.
- **Génération d’un lot** : choix du client (ou création), quantité, numéro de départ proposé automatiquement (dernier numéro émis + 1, modifiable), contrôle des numéros (refus si chevauchement avec un lot existant du même client), plafond de 500 jetons par lot, choix du dégradé, aperçu en direct d’un jeton et de la planche.
- **Dégradés** : 12 dégradés prédéfinis dans `src/features/jetons/gradients.ts`, sélecteur visuel avec pastilles, et option « Alterner les dégradés » qui fait tourner les dégradés sélectionnés d’un jeton à l’autre. Le dégradé reste modifiable à la réimpression.
- **Planche imprimable** : page dédiée en CSS `@media print`, A4 portrait, grille 3 colonnes × 6 lignes (18 jetons par page), traits de coupe discrets, sauts de page propres, `print-color-adjust: exact` pour conserver les dégradés. Bouton « Imprimer / Enregistrer en PDF » (`window.print()`). Aucune dépendance PDF. La dernière page peut être incomplète.
- **Historique des lots** : tableau (client, plage, quantité, dégradé, date, auteur) avec actions : réimprimer le lot entier, réimprimer quelques numéros (saisie `41, 43, 50-52`) sans renuméroter, et dupliquer (dernier numéro + 1).
- Les valeurs du client (nom, tarifs, pénalité, sous-titre) sont **figées (snapshot)** dans le lot à la génération.

### Routes
- `/dashboard/outils/jetons` : formulaire, aperçu et historique (gérant et opérateur).
- `/dashboard/outils/jetons/[lotId]/imprimer` : planche imprimable (sidebar et en-tête masqués à l’impression).

### Accès
La permission `jetons:*` est accordée au **gérant** et à l’**opérateur** dans `src/lib/permissions.ts`. Le **technicien** n’y a pas accès (ni dans le menu, ni via les routes). Le rôle est vérifié côté serveur dans chaque page et Server Action (`requireRole()`).

## Structure du projet

Le code métier est organisé dans `src/features/` (canonique) et ré-exporté depuis `features/` à la racine pour la compatibilité avec drizzle-kit et l’alias `@/` :

```text
src/features/jetons/
├── actions.ts          # Server Actions (génération, duplication, réimpression, dégradé, fiche client)
├── queries.ts          # Requêtes Drizzle (lecture/écriture)
├── schemas.ts          # Schémas Zod partagés (formulaire + actions)
├── gradients.ts        # 12 dégradés prédéfinis + utilitaires
├── numbering.ts        # Prochain numéro, détection de chevauchement, parsing de plages
├── components/         # Jeton (unique, aperçu + impression), planche, formulaire, dégradés, historique
└── numbering.test.ts   # Tests unitaires
```

Les pages restent minces (`app/dashboard/outils/jetons/` et `app/dashboard/outils/jetons/[lotId]/imprimer/`).

## Modèle de données (Drizzle)

Nouveau fichier `src/db/schema/jetons.ts`, exporté dans `src/db/schema/index.ts` :

- **`jeton_clients`** : `id`, `nom`, `sous_titre`, `telephone` (nullable), `tarif_courant` (entier), `tarif_groupe` (entier), `devise_tarif`, `penalite_perte` (entier), `devise_penalite`, `gradient_defaut`, `actif`, `created_at`, `updated_at`.
- **`jeton_lots`** : `id`, `client_id`, snapshot du client (`client_nom`, `client_sous_titre`, `client_telephone`, `tarif_courant`, `tarif_groupe`, `devise_tarif`, `penalite_perte`, `devise_penalite`), `numero_debut`, `quantite`, `gradient` (id ou mode `alterne:id1,id2,...`), `cree_par`, `created_at`.

Les montants sont des entiers et la devise est toujours explicite. La migration se génère avec `pnpm db:generate` et s'applique avec `pnpm db:migrate`.

### Où modifier quoi

| Souhait | Fichier |
| --- | --- |
| Ajouter un dégradé | `src/features/jetons/gradients.ts` |
| Modifier la règle de numérotation / plafond | `src/features/jetons/numbering.ts` |
| Ajouter/champ de formulaire | `src/features/jetons/schemas.ts` + `components/formulaire.tsx` |
| Changer le rendu d’un jeton | `src/features/jetons/components/jeton-card.tsx` |
| Modifier la planche d’impression | `src/features/jetons/components/planche.tsx` |
| Ajouter une règle de permission | `src/lib/permissions.ts` |
| Ajouter un lien de menu | `lib/navigation.ts` + `components/nav-main.tsx` / `nav-secondary.tsx` |

## Roadmap

- [x] Authentification Better Auth avec rôles
- [x] Demandes, pointage, caisse, planning
- [x] **Générateur de jetons de charge**
- [ ] Lien avec la caisse (service payant)
- [ ] Logo personnalisé par client
- [ ] Export PDF côté serveur

## Après

Une fois le générateur en place, les pistes d’évolution sont :
- **Lien avec la caisse** : les jetons vendus deviennent un service payant enregistré en caisse.
- **Logo personnalisé par client** : afficher le logo du client sur ses jetons.
- **Export PDF côté serveur** : générer le PDF sans passer par l’impression navigateur.

## Scripts utiles

```bash
npm run dev
npm run build
npm run lint
npm run db:generate
npm run db:migrate
npm run db:seed
npm run db:studio
```
