"use client";

import { useMemo } from "react";
import type { JetonLot } from "@/app/db/schema";
import { Jeton } from "@/src/features/jetons/components/jeton-card";
import { gradientPourRang } from "@/src/features/jetons/gradients";
import { formaterNumero } from "@/src/features/jetons/numbering";
import { JETONS_PAR_PLANCHE } from "@/src/features/jetons/gradients";

export interface PlancheImprimableProps {
  lot: JetonLot & {
    gradient: string;
  };
  /** Numéros explicits à imprimer (triés, dédoublonnés). Si omis, imprime
   *  toute la plage du lot (numeroDebut … numeroDebut + quantite - 1). */
  numeros?: number[];
}

/**
 * Planche imprimable A4 portrait : 18 jetons par page (3 colonnes × 6 lignes).
 *
 * Chaque jeton a `break-inside: avoid` pour ne jamais être coupé entre deux
 * pages. Un saut de page forcé est ajouté tous les 18 jetons ; la dernière
 * page peut être incomplète.
 */
export function PlancheImprimable({ lot, numeros }: PlancheImprimableProps) {
  const debut = lot.numeroDebut;
  const total = lot.quantite;

  // Numéros à imprimer : liste explicite ou plage complète du lot.
  const numerosImprimes = useMemo(() => {
    if (numeros && numeros.length > 0) {
      return [...new Set(numeros)].sort((a, b) => a - b);
    }
    return Array.from({ length: total }, (_, i) => debut + i);
  }, [numeros, debut, total]);

  const pages = useMemo(() => {
    const resultats: number[][] = [];
    for (let i = 0; i < numerosImprimes.length; i += JETONS_PAR_PLANCHE) {
      resultats.push(numerosImprimes.slice(i, i + JETONS_PAR_PLANCHE));
    }
    return resultats;
  }, [numerosImprimes]);

  const affichePlage = () => {
    if (numeros && numeros.length > 0) {
      return `${formaterNumero(numerosImprimes[0])} … ${formaterNumero(
        numerosImprimes[numerosImprimes.length - 1]
      )} (${numerosImprimes.length})`;
    }
    return `${formaterNumero(debut)} à ${formaterNumero(debut + total - 1)}`;
  };

  return (
    <div className="print-sheet">
      {pages.map((numerosPage, indexPage) => (
        <div
          key={indexPage}
          className="page break-after:page"
          data-page={indexPage + 1}
        >
          <div className="grid grid-cols-3 gap-3">
            {numerosPage.map((numero, rang) => {
              const gradient = gradientPourRang(lot.gradient, rang);
              return (
                <Jeton
                  key={numero}
                  print
                  numero={numero}
                  clientNom={lot.clientNom}
                  sousTitre={lot.clientSousTitre}
                  tarifCourant={lot.tarifCourant}
                  tarifGroupe={lot.tarifGroupe}
                  deviseTarif={lot.deviseTarif}
                  montantCharge={lot.montantCharge}
                  deviseCharge={lot.deviseCharge}
                  penalitePerte={lot.penalitePerte}
                  devisePenalite={lot.devisePenalite}
                  gradient={gradient}
                />
              );
            })}
          </div>
          <div className="mt-1 text-[9px] text-center text-muted-foreground">
            {lot.clientNom} · {lot.clientSousTitre} · {affichePlage()} ·
            Page {indexPage + 1} / {pages.length}
          </div>
        </div>
      ))}
    </div>
  );
}
