import { requireRole } from "@/lib/session";
import { getJetonClients, getJetonLots } from "@/src/features/jetons/queries";
import { FormulaireGeneration } from "@/src/features/jetons/components/formulaire";
import { Historique } from "@/src/features/jetons/components/historique";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function JetonsPage() {
  await requireRole(["gerant", "operateur"]);

  const [clients, lots] = await Promise.all([
    getJetonClients({ actif: true }),
    getJetonLots({}),
  ]);

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">
            Nouveaux jetons
          </h1>
          <p className="text-sm text-muted-foreground">
            Générez des lots de jetons de charge, contrôlez les numéros et
            imprimez des planches A4 (18 jetons par page).
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Génération d’un lot</CardTitle>
          <CardDescription>
            Choisissez un client, la quantité, le numéro de départ et le
            dégradé. Aperçu en direct avant impression.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FormulaireGeneration clients={clients} lots={lots} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Historique des lots</CardTitle>
          <CardDescription>
            Réimprimez un lot entier, quelques numéros ou dupliquez un lot.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Historique lots={lots} />
        </CardContent>
      </Card>
    </section>
  );
}
