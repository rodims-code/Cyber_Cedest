CREATE TYPE "pointage_statut" AS ENUM('en_cours', 'termine', 'a_verifier');--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "heure_ouverture" text;--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "heure_fermeture" text;--> statement-breakpoint
ALTER TABLE "pointages" ADD COLUMN "jour" date;--> statement-breakpoint
ALTER TABLE "pointages" ADD COLUMN "statut" "pointage_statut" DEFAULT 'en_cours'::"pointage_statut" NOT NULL;--> statement-breakpoint
ALTER TABLE "pointages" ADD COLUMN "depart_auto" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pointages" ADD COLUMN "a_verifier" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pointages" ADD COLUMN "doublon" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pointages" ADD COLUMN "auto_vu" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "pointages" SET "jour" = "date";--> statement-breakpoint
UPDATE "pointages"
SET
  "statut" = CASE
    WHEN "depart" IS NULL THEN 'en_cours'::"pointage_statut"
    WHEN "valide_le" IS NULL THEN 'a_verifier'::"pointage_statut"
    ELSE 'termine'::"pointage_statut"
  END,
  "a_verifier" = ("depart" IS NOT NULL AND "valide_le" IS NULL);--> statement-breakpoint
WITH ranked AS (
  SELECT
    "id",
    row_number() OVER (
      PARTITION BY "user_id", "jour"
      ORDER BY ("depart" IS NULL) DESC, "arrivee", "id"
    ) AS duplicate_rank
  FROM "pointages"
)
UPDATE "pointages" AS p
SET
  "doublon" = true,
  "a_verifier" = true,
  "statut" = 'a_verifier'::"pointage_statut"
FROM ranked
WHERE p."id" = ranked."id" AND ranked.duplicate_rank > 1;--> statement-breakpoint
ALTER TABLE "pointages" ALTER COLUMN "jour" SET NOT NULL;--> statement-breakpoint
DROP INDEX "pointages_user_open_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "pointages_user_open_unique" ON "pointages" ("user_id") WHERE "depart" IS NULL;--> statement-breakpoint
CREATE INDEX "pointages_statut_jour_idx" ON "pointages" ("statut","jour");--> statement-breakpoint
CREATE INDEX "pointages_a_verifier_jour_idx" ON "pointages" ("a_verifier","jour");--> statement-breakpoint
CREATE UNIQUE INDEX "pointages_user_jour_unique" ON "pointages" ("user_id","jour") WHERE "doublon" = false;