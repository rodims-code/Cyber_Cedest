import { requireRole } from "@/lib/session";
import { getAllFormations } from "@/features/formations/queries";
import { FormationDialog } from "@/features/formations/formation-dialog";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMontant } from "@/lib/format";
import { Check, X } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function GerantFormationsPage() {
  await requireRole(["gerant"]);

  const formations = await getAllFormations();

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Formations</h1>
          <p className="text-sm text-muted-foreground">
            Catalogue des formations : créer, modifier, publier.
          </p>
        </div>
        <FormationDialog />
      </div>

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-40">Titre</TableHead>
              <TableHead className="w-48">Catégorie</TableHead>
              <TableHead className="text-center w-24">Niveau</TableHead>
              <TableHead className="text-center w-20">Mode</TableHead>
              <TableHead className="text-right w-24">Prix</TableHead>
              <TableHead className="text-center w-16">Publié</TableHead>
              <TableHead className="text-center w-16">Ordre</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {formations.map((f) => (
              <TableRow key={f.id} className="hover:bg-muted/50 transition-colors">
                <TableCell className="font-medium">{f.titre}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {f.categorie}
                </TableCell>
                <TableCell className="text-sm text-center">{f.niveau}</TableCell>
                <TableCell className="text-sm text-center text-muted-foreground">
                  {f.mode}
                </TableCell>
                <TableCell className="text-right text-sm font-medium">
                  {f.prixCents === null ? (
                    <span className="text-muted-foreground">—</span>
                  ) : (
                    formatMontant(f.prixCents, f.devise as "USD" | "CDF")
                  )}
                </TableCell>
                <TableCell className="text-center">
                  {f.publiee ? (
                    <Check className="size-4 text-emerald-500" />
                  ) : (
                    <X className="size-4 text-muted-foreground" />
                  )}
                </TableCell>
                <TableCell className="text-center text-sm">{f.ordre}</TableCell>
                <TableCell className="text-center">
                  <Button size="sm" variant="outline" disabled>
                    Modifier
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {formations.length === 0 && (
        <div className="rounded-xl border bg-muted/50 p-8 text-center">
          <p className="text-sm text-muted-foreground">
            Aucune formation pour le moment.
          </p>
        </div>
      )}
    </div>
  );
}
