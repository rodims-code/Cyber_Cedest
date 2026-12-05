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
  /** Montant de la charge téléphonique (optionnel). */
  montantCharge?: number | null;
  deviseCharge?: string;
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
  montantCharge,
  deviseCharge,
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
      className={cn(
        "relative rounded-2xl border overflow-hidden flex flex-col break-inside-avoid shadow-sm",
        print
          ? "w-[56mm] h-[76mm] border-[0.4px] border-black/20"
          : "w-full border border-border"
      )}
    >
      {/* Dégradé de fond du jeton (imprimé via print-color-adjust: exact). */}
      <div
        className="absolute inset-0 rounded-2xl overflow-hidden -z-10 opacity-90"
        style={gradientStyle}
      />

      {/* Contenu par-dessus le dégradé. */}
      <div className={cn("relative z-10 flex flex-col h-full p-3 text-sm", print ? "text-black" : "")}>
        <header className="mb-2">
          <p className="font-bold leading-tight">{clientNom}</p>
          {sousTitre && (
            <p className="text-[10px] uppercase tracking-wider leading-none mt-0.5 opacity-80">
              {sousTitre}
            </p>
          )}
        </header>

        <div className="flex-1 flex flex-col">
          {/* Badge numéro sur fond rouge. */}
          <div
            className="inline-flex items-center justify-center rounded-md px-2 py-0.5 font-bold text-[11px] leading-none uppercase tracking-tight bg-red-600 text-white shadow-sm"
          >
            JETON N° {numeroAffiche}
          </div>
          <div className="mt-2 flex-1" />
          {/* Tarifs. */}
          <dl className="space-y-0.5 text-[10px] leading-none">
            {montantCharge != null && montantCharge > 0 && (
              <dd className="flex items-baseline gap-0.5">
                <span className="opacity-60">Montant :</span>{" "}
                <span className="font-semibold">{montantCharge}</span>{" "}
                <span className="opacity-50">{deviseCharge ?? deviseTarif}</span>
              </dd>
            )}
            <dt className="opacity-70">Charge :</dt>
            <dd className="flex items-baseline gap-0.5">
              <span className="opacity-60">Courant :</span>{" "}
              <span className="font-semibold">{tarifCourant}</span>{" "}
              <span className="opacity-50">{deviseTarif}</span>
            </dd>
            <dd className="flex items-baseline gap-0.5">
              <span className="opacity-60">Groupe :</span>{" "}
              <span className="font-semibold">{tarifGroupe}</span>{" "}
              <span className="opacity-50">{deviseTarif}</span>
            </dd>
          </dl>
        </div>

        {/* Bandeau perte de jeton en bas. */}
        <footer className="mt-2 rounded-lg border px-2 py-0.5 text-[9px] leading-none font-semibold text-center uppercase tracking-tight bg-orange-500/10 text-orange-700 border-orange-200">
          PERTE DE JETON : {penalitePerte} {devisePenalite}
        </footer>
      </div>

      {print && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          fill="none"
          stroke="currentColor"
          strokeWidth={0.3}
        >
          <rect x="0.5" y="0.5" width="55" height="75" rx="4" className="opacity-30" />
        </svg>
      )}
    </div>
  );
}
