"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  dupliquerLotAction,
  reimprimerSelectionAction,
} from "@/src/features/jetons/actions";
import {
  gradientParId,
  estModeAlterne,
  idsModeAlterne,
} from "@/src/features/jetons/gradients";
import { formaterNumero } from "@/src/features/jetons/numbering";
import {
  PrinterIcon,
  CopyIcon,
  RefreshCwIcon,
} from "lucide-react";
import type { JetonLotWithClient } from "@/app/db/schema";

/** Nom lisible d'un dégradé stocké (simple ou alterner). */
function getGradientNomDisplay(gradient: string): string {
  if (estModeAlterne(gradient)) {
    const ids = idsModeAlterne(gradient);
    return `Alterner (${ids.join(", ")})`;
  }
  return gradientParId(gradient).nom;
}

export interface HistoriqueProps {
  lots: JetonLotWithClient[];
}

export function Historique({ lots }: HistoriqueProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [reimprinterOuvert, setReimprinterOuvert] = useState(false);
  const [lotCourant, setLotCourant] = useState<JetonLotWithClient | null>(
    null
  );
  const [selectionTexte, setSelectionTexte] = useState("");

  const handleDupliquer = async (lotId: number) => {
    startTransition(async () => {
      const res = await dupliquerLotAction({ lotId });
      if (res.ok) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.error ?? "Échec de la duplication.");
      }
    });
  };

  const handleReimprimerSelection = async () => {
    if (!lotCourant) return;
    startTransition(async () => {
      const res = await reimprimerSelectionAction({
        lotId: lotCourant.id,
        numeros: selectionTexte,
      });
      if (res.ok) {
        toast.success(res.message);
        const qs = `?numeros=${encodeURIComponent(selectionTexte)}`;
        router.push(
          `/dashboard/outils/jetons/${lotCourant.id}/imprimer${qs}`
        );
        setReimprinterOuvert(false);
        setSelectionTexte("");
      } else {
        toast.error(res.error ?? "Sélection invalide.");
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[18%]">Client</TableHead>
              <TableHead className="w-[20%]">Plage</TableHead>
              <TableHead className="w-[9%]">Qté</TableHead>
              <TableHead>Dégradé</TableHead>
              <TableHead className="w-[18%]">Date</TableHead>
              <TableHead className="w-[13%]">Auteur</TableHead>
              <TableHead className="w-[22%] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lots.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  Aucun lot de jetons enregistré pour l’instant.
                </TableCell>
              </TableRow>
            ) : (
              lots.map((lot) => (
                <TableRow key={lot.id}>
                  <TableCell className="font-medium">{lot.clientNom}</TableCell>
                  <TableCell>
                    {formaterNumero(lot.numeroDebut)} à{" "}
                    {formaterNumero(lot.numeroDebut + lot.quantite - 1)}
                  </TableCell>
                  <TableCell className="text-numeric">{lot.quantite}</TableCell>
                  <TableCell>
                    <span className="text-[10px] leading-none">
                      {getGradientNomDisplay(lot.gradient)}
                    </span>
                  </TableCell>
                  <TableCell>
                    {new Date(lot.createdAt).toLocaleString("fr-FR", {
                      timeZone: "Africa/Kinshasa",
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </TableCell>
                  <TableCell>{lot.creePar}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          router.push(
                            `/dashboard/outils/jetons/${lot.id}/imprimer`
                          )
                        }
                      >
                        <PrinterIcon size={14} />
                        Réimprimer
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setLotCourant(lot);
                          setSelectionTexte("");
                          setReimprinterOuvert(true);
                        }}
                      >
                        <RefreshCwIcon size={14} />
                        Sélection
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDupliquer(lot.id)}
                      >
                        <CopyIcon size={14} />
                        Dupliquer
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog
        open={reimprinterOuvert}
        onOpenChange={setReimprinterOuvert}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Réimprimer quelques numéros</DialogTitle>
            <DialogDescription>
              Saisissez les numéros à réimprimer, séparés par une virgule.
              Exemple : <code className="font-mono">41, 43, 50-52</code>
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              handleReimprimerSelection();
            }}
          >
            <div className="space-y-1">
              <Label htmlFor="reimprinter-numeros">Numéros</Label>
              <Input
                id="reimprinter-numeros"
                className="font-mono text-sm"
                value={selectionTexte}
                onChange={(e) => setSelectionTexte(e.target.value)}
                placeholder="41, 43, 50-52"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReimprinterOuvert(false)}
              >
                Annuler
              </Button>
              <Button type="submit">Réimprimer la sélection</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
