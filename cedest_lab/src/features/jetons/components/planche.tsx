"use client";

import { useMemo } from "react";
import type { JetonLot } from "@/app/db/schema";
import { Jeton } from "@/src/features/jetons/components/jeton-card";
import { gradientPourRang } from "@/src/features/jetons/gradients";
import { decouperEnPlanches } from "@/src/features/jetons/numbering";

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
 * Chaque groupe est rendu dans une feuille A4 dédiée pour éviter les
 * coupures automatiques de jetons entre les pages.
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

  const pages = useMemo(
    () => decouperEnPlanches(numerosImprimes),
    [numerosImprimes]
  );

  return (
    <div className="print-sheets">
      {pages.map((numerosPage, indexPage) => (
        <section
          key={indexPage}
          className="sheet"
          data-page={indexPage + 1}
        >
          <div className="grid">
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
                  penalitePerte={lot.penalitePerte}
                  devisePenalite={lot.devisePenalite}
                  gradient={gradient}
                />
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
