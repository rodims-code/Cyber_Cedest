import { notFound } from "next/navigation";

import { requireRole } from "@/lib/session";
import { getPaiementParRecu } from "@/features/formations/inscriptions-queries";
import { telephoneDepuisEmail } from "@/lib/email-par-telephone";
import { formatMontant } from "@/lib/format";
import { formatDateLongueKinshasa, formatHeureKinshasa } from "@/lib/format";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function EleveRecuPage({
  params,
}: {
  params: { recuNumero: string };
}) {
  const session = await requireRole(["eleve"]);
  const email = session.user.email;
  const telephone = email ? telephoneDepuisEmail(email) : null;

  if (!telephone) {
    notFound();
  }

  const paiement = await getPaiementParRecu(params.recuNumero, telephone);

  if (!paiement) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-background p-6 sm:p-10">
      <main className="max-w-2xl mx-auto">
        <nav className="mb-6">
          <Link href="/dashboard/eleve/recu" className="text-sm text-primary hover:underline">
            ← Retour aux reçus
          </Link>
        </nav>

        <div className="rounded-xl border bg-card p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold">Reçu de paiement</h1>
              <p className="text-sm text-muted-foreground">
                Formation Cyber Cedest
              </p>
            </div>
            <div className="text-right">
              <div className="text-2xl font-mono font-bold">
                {paiement.recuNumero}
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm mb-6">
            <dt className="text-muted-foreground">Reçu</dt>
            <dd className="font-medium">{paiement.recuNumero}</dd>

            <dt className="text-muted-foreground">Formation</dt>
            <dd className="font-medium">{paiement.titre}</dd>

            <dt className="text-muted-foreground">Élève</dt>
            <dd className="font-medium">
              {paiement.nom} ({telephone})
            </dd>

            <dt className="text-muted-foreground">Montant</dt>
            <dd className="font-medium">
              {formatMontant(paiement.montantCents, paiement.devise as "USD" | "CDF")}
            </dd>

            <dt className="text-muted-foreground">Moyen de paiement</dt>
            <dd className="font-medium">{paiement.moyen}</dd>

            <dt className="text-muted-foreground">Statut</dt>
            <dd className={`font-medium ${
              paiement.statut === "annule" ? "text-destructive" : "text-emerald-600"
            }`}>
              {paiement.statut === "annule" ? "Annulé" : "Valide"}
            </dd>

            <dt className="text-muted-foreground">Date et heure</dt>
            <dd className="font-medium">
              {formatDateLongueKinshasa(new Date(paiement.createdAt))} à{" "}
              {formatHeureKinshasa(new Date(paiement.createdAt))}
            </dd>
          </dl>

          <div className="bg-muted/50 rounded-lg p-4 mt-6">
            <p className="text-xs text-muted-foreground mb-2">
              Conservez ce reçu. Il atteste de votre paiement pour la formation
              "{paiement.titre}".
            </p>
            <p className="text-xs text-muted-foreground">
              Cyber Cedest – Kinshasa, RDC.
            </p>
          </div>

          <div className="mt-6 flex gap-3">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center justify-center rounded-lg border border-input bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted hover:text-primary-foreground"
            >
              Imprimer ce reçu
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
