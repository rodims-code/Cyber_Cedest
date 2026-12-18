import { requireRole } from "@/lib/session";
import { getPaiementsEleve, getPaiementParRecu } from "@/features/formations/inscriptions-queries";
import { telephoneDepuisEmail } from "@/lib/email-par-telephone";
import { formatMontant } from "@/lib/format";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function EleveRecusPage() {
  const session = await requireRole(["eleve"]);
  const email = session.user.email;
  const telephone = email ? telephoneDepuisEmail(email) : null;

  if (!telephone) {
    return (
      <div className="p-8 text-center">
        <h1 className="text-xl font-bold">Mes reçus</h1>
        <p className="text-sm text-muted-foreground mt-2">
          Impossible d'identifier votre compte.
        </p>
      </div>
    );
  }

  const paiements = await getPaiementsEleve(telephone);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Mes reçus</h1>
          <p className="text-sm text-muted-foreground">
            Liste de vos paiements de formations.
          </p>
        </div>
      </div>

      {paiements.length === 0 ? (
        <div className="rounded-xl border bg-muted/50 p-8 text-center">
          <p className="text-sm text-muted-foreground">
            Aucun reçu pour le moment.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-muted-foreground border-b">
                  <th className="pb-3 font-mono">Reçu</th>
                  <th className="pb-3">Formation</th>
                  <th className="pb-3 text-right">Montant</th>
                  <th className="pb-3">Moyen</th>
                  <th className="pb-3 text-center">Statut</th>
                  <th className="pb-3">Date</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {paiements.map((p: any) => (
                  <tr key={p.id} className="border-b">
                    <td className="py-3 font-mono">{p.recuNumero}</td>
                    <td className="py-3">{p.titre}</td>
                    <td className="py-3 text-right font-medium">
                      {formatMontant(p.montantCents, p.devise as "USD" | "CDF")}
                    </td>
                    <td className="py-3 text-muted-foreground">{p.moyen}</td>
                    <td className="py-3 text-center">
                      <span
                        className={`px-2 py-1 rounded text-xs font-medium ${
                          p.statut === "annule"
                            ? "bg-destructive/10 text-destructive"
                            : "bg-emerald/10 text-emerald-700"
                        }`}
                      >
                        {p.statut === "annule" ? "Annulé" : "Valide"}
                      </span>
                    </td>
                    <td className="py-3 text-muted-foreground">
                      {new Date(p.createdAt).toLocaleDateString("fr-FR")}
                    </td>
                    <td className="py-3 text-right">
                      <Link
                        href={`/dashboard/eleve/reçus/${p.recuNumero}`}
                        className="text-sm text-primary hover:underline"
                      >
                        Voir / Imprimer
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
