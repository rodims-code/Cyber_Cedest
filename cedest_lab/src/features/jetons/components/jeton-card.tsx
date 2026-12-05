"use client";

import { cn } from "@/lib/utils";
import type { Gradient } from "@/src/features/jetons/gradients";
import { formaterNumero } from "@/src/features/jetons/numbering";

export interface JetonProps {
  /** Numéro entier du jeton. */
  numero: number;
  /** Données snapshot du client. */
  clientNom: string;
  sousTitre: string;
  tarifCourant: number;
  tarifGroupe: number;
  deviseTarif: string;
  penalitePerte: number;
  devisePenalite: string;
  gradient: Gradient;
  /** Quand true, dimensions exactes en mm pour l'impression A4. */
  print?: boolean;
}

export function Jeton({
  numero,
  clientNom,
  sousTitre,
  tarifCourant,
  tarifGroupe,
  deviseTarif,
  penalitePerte,
  devisePenalite,
  gradient,
  print = false,
}: JetonProps) {
  const numeroAffiche = formaterNumero(numero);
  const gradientStyle = {
    background: `linear-gradient(135deg, ${gradient.from}, ${gradient.to})`,
  };

  return (
    <div
      data-jeton={print ? "" : undefined}
      className={cn(
        "relative box-border flex flex-col overflow-hidden break-inside-avoid",
        print
          ? "jeton-print"
          : "w-full rounded-2xl border border-border shadow-sm"
      )}
      style={gradientStyle}
    >
      <div
        className={cn(
          "relative z-10 flex flex-col h-full p-3 text-sm",
          print && "jeton-content text-black"
        )}
      >
        <header className={cn("mb-2", print && "jeton-header")}>
          <p className={cn("font-bold leading-tight", print && "jeton-name")}>
            {clientNom}
          </p>
          {sousTitre && (
            <p
              className={cn(
                "text-[10px] uppercase tracking-wider leading-none mt-0.5 opacity-80",
                print && "jeton-subtitle"
              )}
            >
              {sousTitre}
            </p>
          )}
        </header>

        <div className={cn("flex-1 flex flex-col", print && "jeton-details")}>
          <div
            className={cn(
              "inline-flex items-center justify-center rounded-md px-2 py-0.5 font-bold text-[11px] leading-none uppercase tracking-tight bg-red-600 text-white shadow-sm",
              print && "jeton-number"
            )}
          >
            JETON N° {numeroAffiche}
          </div>
          {!print && <div className="mt-2 flex-1" />}
          <dl
            className={cn(
              "space-y-0.5 text-[10px] leading-none",
              print && "jeton-prices"
            )}
          >
            <dd className="flex items-baseline gap-0.5">
              <span className="opacity-60">Charge : Courant :</span>
              <span className="font-semibold">{tarifCourant}</span>
              <span className="opacity-50">
                {print && deviseTarif === "CDF" ? "fc" : deviseTarif}
              </span>
            </dd>
            <dd className="flex items-baseline gap-0.5">
              <span className="opacity-60">Groupe :</span>{" "}
              <span className="font-semibold">{tarifGroupe}</span>{" "}
              <span className="opacity-50">
                {print && deviseTarif === "CDF" ? "fc" : deviseTarif}
              </span>
            </dd>
          </dl>
        </div>

        <footer
          className={cn(
            "mt-2 rounded-lg border px-2 py-0.5 text-[9px] leading-none font-semibold text-center uppercase tracking-tight bg-orange-500/10 text-orange-700 border-orange-200",
            print && "jeton-footer"
          )}
        >
          PERTE DE JETON : {penalitePerte}{" "}
          {print && devisePenalite === "USD" ? "$" : devisePenalite}
        </footer>
      </div>
    </div>
  );
}
