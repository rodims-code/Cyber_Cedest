CREATE TABLE "jeton_clients" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "jeton_clients_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nom" text NOT NULL,
	"sous_titre" text DEFAULT 'CHARGE TELEPHONE & POWER' NOT NULL,
	"telephone" text,
	"tarif_courant" integer DEFAULT 500 NOT NULL,
	"tarif_groupe" integer DEFAULT 1000 NOT NULL,
	"devise_tarif" text DEFAULT 'CDF' NOT NULL,
	"penalite_perte" integer DEFAULT 5 NOT NULL,
	"devise_penalite" text DEFAULT 'USD' NOT NULL,
	"gradient_defaut" text DEFAULT 'ambre' NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jeton_lots" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "jeton_lots_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"client_id" integer NOT NULL,
	"client_nom" text NOT NULL,
	"client_sous_titre" text NOT NULL,
	"client_telephone" text,
	"tarif_courant" integer NOT NULL,
	"tarif_groupe" integer NOT NULL,
	"devise_tarif" text NOT NULL,
	"penalite_perte" integer NOT NULL,
	"devise_penalite" text NOT NULL,
	"numero_debut" integer NOT NULL,
	"quantite" integer NOT NULL,
	"gradient" text NOT NULL,
	"cree_par" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "jeton_clients_nom_idx" ON "jeton_clients" ("nom");--> statement-breakpoint
CREATE INDEX "jeton_lots_client_idx" ON "jeton_lots" ("client_id");--> statement-breakpoint
CREATE INDEX "jeton_lots_created_idx" ON "jeton_lots" ("created_at");--> statement-breakpoint
ALTER TABLE "jeton_lots" ADD CONSTRAINT "jeton_lots_client_id_jeton_clients_id_fkey" FOREIGN KEY ("client_id") REFERENCES "jeton_clients"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "jeton_lots" ADD CONSTRAINT "jeton_lots_cree_par_user_id_fkey" FOREIGN KEY ("cree_par") REFERENCES "user"("id") ON DELETE RESTRICT;