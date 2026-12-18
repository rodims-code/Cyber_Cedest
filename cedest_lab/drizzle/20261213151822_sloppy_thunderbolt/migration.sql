CREATE TYPE "formation_mode" AS ENUM('presentiel', 'en_ligne', 'les_deux');--> statement-breakpoint
CREATE TYPE "inscription_statut" AS ENUM('en_attente', 'payee', 'expiree', 'annulee');--> statement-breakpoint
CREATE TYPE "paiement_moyen" AS ENUM('especes', 'mpesa', 'airtel', 'orange');--> statement-breakpoint
CREATE TYPE "paiement_statut" AS ENUM('valide', 'annule');--> statement-breakpoint
CREATE TABLE "activation_codes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "activation_codes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"code_hash" text NOT NULL,
	"expire_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"cree_par" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "compteurs_recu" (
	"annee" integer PRIMARY KEY,
	"dernier" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eleves" (
	"user_id" text NOT NULL UNIQUE,
	"telephone" text NOT NULL UNIQUE,
	"nom" text NOT NULL,
	"active_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "formations" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "formations_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"slug" text NOT NULL UNIQUE,
	"titre" text NOT NULL,
	"description" text NOT NULL,
	"categorie" text NOT NULL,
	"niveau" text NOT NULL,
	"prerequis" text NOT NULL,
	"duree_label" text NOT NULL,
	"mode" "formation_mode" NOT NULL,
	"programme" text NOT NULL,
	"certificat" boolean DEFAULT false NOT NULL,
	"prix_cents" integer,
	"devise" text DEFAULT 'USD' NOT NULL,
	"publiee" boolean DEFAULT true NOT NULL,
	"ordre" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inscriptions_formation" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "inscriptions_formation_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"code" text NOT NULL UNIQUE,
	"formation_id" integer NOT NULL,
	"nom" text NOT NULL,
	"telephone" text NOT NULL,
	"mode_choisi" text NOT NULL,
	"statut" "inscription_statut" DEFAULT 'en_attente'::"inscription_statut" NOT NULL,
	"expire_at" timestamp with time zone NOT NULL,
	"user_id" text,
	"ip_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "paiements_formation" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "paiements_formation_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"inscription_id" integer NOT NULL UNIQUE,
	"montant_cents" integer NOT NULL,
	"devise" text DEFAULT 'USD' NOT NULL,
	"moyen" "paiement_moyen" NOT NULL,
	"reference_mobile" text,
	"recu_annee" integer NOT NULL,
	"recu_seq" integer NOT NULL,
	"recu_numero" text NOT NULL UNIQUE,
	"confirme_par" text NOT NULL,
	"site_id" text NOT NULL,
	"caisse_id" integer,
	"statut" "paiement_statut" DEFAULT 'valide'::"paiement_statut" NOT NULL,
	"annule_par" text,
	"annule_at" timestamp with time zone,
	"motif_annulation" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_events" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "rate_events_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"kind" text NOT NULL,
	"cle" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "formations_slug_idx" ON "formations" ("slug");--> statement-breakpoint
CREATE INDEX "inscriptions_formation_telephone_formation_idx" ON "inscriptions_formation" ("telephone","formation_id");--> statement-breakpoint
CREATE UNIQUE INDEX "inscriptions_formation_active_unique" ON "inscriptions_formation" ("telephone","formation_id") WHERE "statut" IN ('en_attente', 'payee');--> statement-breakpoint
CREATE UNIQUE INDEX "paiements_formation_recu_unique" ON "paiements_formation" ("recu_annee","recu_seq");--> statement-breakpoint
CREATE INDEX "rate_events_kind_cle_created_idx" ON "rate_events" ("kind","cle","created_at");--> statement-breakpoint
ALTER TABLE "activation_codes" ADD CONSTRAINT "activation_codes_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "activation_codes" ADD CONSTRAINT "activation_codes_cree_par_user_id_fkey" FOREIGN KEY ("cree_par") REFERENCES "user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "eleves" ADD CONSTRAINT "eleves_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "inscriptions_formation" ADD CONSTRAINT "inscriptions_formation_formation_id_formations_id_fkey" FOREIGN KEY ("formation_id") REFERENCES "formations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "inscriptions_formation" ADD CONSTRAINT "inscriptions_formation_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "paiements_formation" ADD CONSTRAINT "paiements_formation_yKupjDMVBpTz_fkey" FOREIGN KEY ("inscription_id") REFERENCES "inscriptions_formation"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "paiements_formation" ADD CONSTRAINT "paiements_formation_confirme_par_user_id_fkey" FOREIGN KEY ("confirme_par") REFERENCES "user"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "paiements_formation" ADD CONSTRAINT "paiements_formation_site_id_sites_id_fkey" FOREIGN KEY ("site_id") REFERENCES "sites"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "paiements_formation" ADD CONSTRAINT "paiements_formation_caisse_id_caisse_id_fkey" FOREIGN KEY ("caisse_id") REFERENCES "caisse"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "paiements_formation" ADD CONSTRAINT "paiements_formation_annule_par_user_id_fkey" FOREIGN KEY ("annule_par") REFERENCES "user"("id") ON DELETE SET NULL;