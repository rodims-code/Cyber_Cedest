"use client";

import { useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { PlancheImprimable } from "@/src/features/jetons/components/planche";
import { parserPlages } from "@/src/features/jetons/numbering";
import { formaterNumero } from "@/src/features/jetons/numbering";
import { Button } from "@/components/ui/button";
import { PrinterIcon } from "lucide-react";
import type { JetonLot } from "@/app/db/schema";

interface PlanchePrintProps {
  lot: JetonLot;
  numerosFromUrl?: string | null;
}

export function PlanchePrint({ lot, numerosFromUrl }: PlanchePrintProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Les numéros à imprimer sont dérivés directement lors du rendu (pas
  // d'appel à setState dans un effet).
  const numeros = useMemo(() => {
    const qs = numerosFromUrl ?? searchParams.get("numeros");
    if (!qs) return undefined;
    return parserPlages(qs);
  }, [numerosFromUrl, searchParams]);

  const handleImprimer = () => {
    window.print();
  };

  const handleRetour = () => {
    router.push("/dashboard/outils/jetons");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-lg font-semibold">Imprimer le lot</h1>
          <p className="text-sm text-muted-foreground">
            {lot.clientNom} · {plageAffiche()}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={handleImprimer}>
            <PrinterIcon className="mr-2 size-4" aria-hidden />
            Imprimer / Enregistrer en PDF
          </Button>
          <Button variant="outline" size="sm" onClick={handleRetour}>
            Retour
          </Button>
        </div>
      </div>

      <div className="print-sheet">
        <PlancheImprimable
          lot={lot as JetonLot & { gradient: string }}
          numeros={numeros}
        />
      </div>

      <p className="text-xs text-muted-foreground">
        Astuce : dans la boîte d’impression, choisissez « Enregistrer au format
        PDF » comme destination.
      </p>
    </div>
  );

  function plageAffiche(): string {
    if (numeros && numeros.length > 0) {
      return `${numeros[0]} … ${numeros[numeros.length - 1]} (${numeros.length})`;
    }
    return `${lot.numeroDebut} à ${formaterNumero(lot.numeroDebut + lot.quantite - 1)}`;
  }
}
