ALTER TABLE "jeton_clients" ADD COLUMN "montant_charge" integer;--> statement-breakpoint
ALTER TABLE "jeton_clients" ADD COLUMN "devise_charge" text DEFAULT 'CDF' NOT NULL;--> statement-breakpoint
ALTER TABLE "jeton_lots" ADD COLUMN "montant_charge" integer;--> statement-breakpoint
ALTER TABLE "jeton_lots" ADD COLUMN "devise_charge" text NOT NULL;