"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { Button, buttonVariants } from "@/components/ui/button";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { cn } from "@/lib/utils";
import type { LeadFormInitialData } from "./lead-form-dialog";

// Chargé uniquement à l'ouverture
const LeadFormDialog = dynamic(
  () => import("./lead-form-dialog").then((mod) => ({ default: mod.LeadFormDialog })),
  { ssr: false }
);

interface FormationCardActionsProps {
  formationId: string;
  formationTitle: string;
  activeFilter: string; // "all" | "presentiel" | "en_ligne"
  prixAffiche?: string; // ex. "25,00 USD"
  inscriptionUrl?: string; // /inscription/<code ou slug>
}

export function FormationCardActions({
  formationId,
  formationTitle,
  activeFilter,
  prixAffiche,
  inscriptionUrl,
}: FormationCardActionsProps) {
  const defaultMsg = `Bonjour Cyber Cedest, je souhaite m'inscrire ou avoir des informations sur la formation : ${formationTitle}.`;

  // Si un prix est affiché et qu'une URL d'inscription existe, on propose l'inscription directe.
  if (prixAffiche && inscriptionUrl) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={inscriptionUrl}
          className={cn(
            buttonVariants({ variant: "default", size: "sm" }),
            "gap-1.5 font-semibold text-xs shadow-xs h-9 px-3"
          )}
        >
          S’inscrire
        </a>
        <WhatsAppButton
          bouton="carte-formation"
          message={defaultMsg}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "gap-2 border-emerald-600/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-semibold text-xs shadow-xs h-9"
          )}
        >
          <span>Écrire sur WhatsApp</span>
        </WhatsAppButton>
      </div>
    );
  }

  // Sinon : formulaire de demande (comportement existant) + WhatsApp.
  const [dialogOpen, setDialogOpen] = React.useState(false);

  const mapFormationId = (): "initiation" | "word" | "excel" | "powerpoint" | "internet" | "conseil" => {
    if (formationId.includes("word")) return "word";
    if (formationId.includes("excel")) return "excel";
    if (formationId.includes("solaire")) return "conseil";
    return "initiation";
  };

  const getInitialData = (): LeadFormInitialData => {
    const formationMode = activeFilter === "en_ligne" ? "en_ligne" : "presentiel";
    return {
      type: "formation",
      title: formationTitle,
      formationId: mapFormationId(),
      formationMode,
    };
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          onClick={() => setDialogOpen(true)}
          className="gap-1.5 bg-primary text-primary-foreground font-semibold text-xs shadow-xs h-9"
        >
          <span>S’inscrire en ligne</span>
        </Button>

        <WhatsAppButton
          bouton="carte-formation"
          message={defaultMsg}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "gap-2 border-emerald-600/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-semibold text-xs shadow-xs h-9"
          )}
        >
          <span>Écrire sur WhatsApp</span>
        </WhatsAppButton>
      </div>

      {dialogOpen && (
        <React.Suspense fallback={null}>
          <LeadFormDialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            initialData={getInitialData()}
          />
        </React.Suspense>
      )}
    </>
  );
}
