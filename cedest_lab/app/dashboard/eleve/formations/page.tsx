import { requireRole } from "@/lib/session";
import { getInscriptionsEleve } from "@/features/formations/inscriptions-queries";
import { telephoneDepuisEmail } from "@/lib/email-par-telephone";
import { formatMontant } from "@/lib/format";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function EleveFormationsPage() {
  const session = await requireRole(["eleve"]);
  const email = session.user.email;
  const telephone = email ? telephoneDepuisEmail(email) : null;

  if (!telephone) {
    return (
      <div className="p-8 text-center">
        <h1 className="text-xl font-bold">Mes formations</h1>
        <p className="text-sm text-muted-foreground mt-2">
          Impossible d'identifier votre compte.
        </p>
      </div>
    );
  }

  const inscriptions = await getInscriptionsEleve(telephone);
  const payees = inscriptions.filter((i: any) => i.statut === "payee");

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Mes formations</h1>
          <p className="text-sm text-muted-foreground">
            Formations pour lesquelles vous avez effectué le paiement.
          </p>
        </div>
      </div>

      {payees.length === 0 ? (
        <div className="rounded-xl border bg-muted/50 p-8 text-center">
          <p className="text-sm text-muted-foreground">
            Aucune formation payée pour le moment.
          </p>
          <p className="text-xs text-muted-foreground mt-2">
            Le contenu des cours sera bientôt disponible ici.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {payees.map((inscription: any) => (
            <div
              key={inscription.id}
              className="rounded-xl border bg-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div>
                <h3 className="font-semibold">{inscription.titre}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {inscription.mode === "presentiel"
                    ? "Présentiel"
                    : "En ligne"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Code : <span className="font-mono">{inscription.code}</span>
                </p>
              </div>
              <div className="text-right">
                <p className="font-medium">
                  {formatMontant(inscription.prixCents ?? 0, "USD" as "USD" | "CDF")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {new Date(inscription.createdAt).toLocaleDateString(
                    "fr-FR"
                  )}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-xl border bg-muted/50 p-4">
        <p className="text-sm text-muted-foreground">
          Le contenu des cours sera bientôt disponible ici (leçons, vidéos,
          quiz, certificats : phases suivantes).
        </p>
      </div>
    </div>
  );
}
