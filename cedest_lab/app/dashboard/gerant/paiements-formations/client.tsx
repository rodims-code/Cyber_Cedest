"use client";

import React, { useState, useEffect } from "react";
import {
  listerPaiementsGerantAction,
  annulerPaiementAction,
} from "@/features/formations/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMontant } from "@/lib/format";
import { toast } from "sonner";
import Link from "next/link";

export function PaiementsFormationsClient() {
  const [filtres, setFiltres] = useState<{
    dateDebut: string;
    dateFin: string;
    agentId: string;
    siteId: string;
    statut: "valide" | "annule" | "";
  }>({
    dateDebut: "",
    dateFin: "",
    agentId: "",
    siteId: "",
    statut: "",
  });

  const [paiements, setPaiements] = useState<Array<any>>([]);
  const [totauxUsd, setTotauxUsd] = useState(0);
  const [loading, setLoading] = useState(false);
  const [annulLoading, setAnnulLoading] = useState<Set<number>>(new Set());

  const load = async () => {
    setLoading(true);
    try {
      const result = await listerPaiementsGerantAction(filtres);
      if (result.ok) {
        setPaiements(result.paiements ?? []);
        setTotauxUsd(result.totauxUsd ?? 0);
      } else {
        toast.error(result.error ?? "Erreur lors du chargement.");
      }
    } catch {
      toast.error("Erreur lors du chargement.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [JSON.stringify(filtres)]);

  const handleAnnuler = async (paiementId: number) => {
    const motif = prompt("Motif de l'annulation (obligatoire) :");
    if (!motif || !motif.trim()) {
      toast.error("Le motif est obligatoire.");
      return;
    }
    setAnnulLoading((prev) => new Set([...prev, paiementId]));
    try {
      const result = await annulerPaiementAction({
        paiementId,
        motifAnnulation: motif.trim(),
      });
      if (result.ok) {
        toast.success(result.message ?? "Paiement annulé.");
        load();
      } else {
        toast.error(result.error ?? "Échec de l'annulation.");
      }
    } catch {
      toast.error("Erreur lors de l'annulation.");
    } finally {
      setAnnulLoading((prev) => {
        const next = new Set(prev);
        next.delete(paiementId);
        return next;
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Inscriptions et paiements</h1>
          <p className="text-sm text-muted-foreground">
            Gestion des inscriptions et paiements de formations.
          </p>
        </div>
        <Link href="/dashboard/gerant/formations">
          <Button variant="outline">
            Retour au catalogue
          </Button>
        </Link>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="p-4 pt-0">
          <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Filtres
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 pb-0">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                Date début
              </label>
              <Input
                type="date"
                value={filtres.dateDebut}
                onChange={(e) =>
                  setFiltres({ ...filtres, dateDebut: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                Date fin
              </label>
              <Input
                type="date"
                value={filtres.dateFin}
                onChange={(e) =>
                  setFiltres({ ...filtres, dateFin: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                Statut
              </label>
              <Input
                value={filtres.statut}
                onChange={(e) =>
                  setFiltres({ ...filtres, statut: e.target.value as any })
                }
                placeholder="valide / annule"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                Agent
              </label>
              <Input
                value={filtres.agentId}
                onChange={(e) =>
                  setFiltres({ ...filtres, agentId: e.target.value })
                }
                placeholder="ID agent"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                Site
              </label>
              <Input
                value={filtres.siteId}
                onChange={(e) =>
                  setFiltres({ ...filtres, siteId: e.target.value })
                }
                placeholder="ID site"
              />
            </div>
            <div className="flex items-end">
              <Button onClick={load} disabled={loading} className="w-full">
                {loading ? "Chargement…" : "Appliquer"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="bg-muted/50 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Total (USD)</span>
          <span className="text-lg font-mono font-bold">
            {formatMontant(totauxUsd, "USD")}
          </span>
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="p-4 pt-0">
          <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Paiements ({paiements.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {paiements.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              Aucun paiement trouvé.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reçu</TableHead>
                  <TableHead className="text-right">Montant</TableHead>
                  <TableHead>Moyen</TableHead>
                  <TableHead className="text-center">Statut</TableHead>
                  <TableHead>Agent</TableHead>
                  <TableHead>Site</TableHead>
                  <TableHead>Formation / Client</TableHead>
                  <TableHead className="text-center">Date</TableHead>
                  <TableHead className="text-right w-24">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paiements.map((p: any) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-sm">
                      {p.recuNumero}
                    </TableCell>
                    <TableCell className="text-right text-sm font-medium">
                      {formatMontant(p.montantCents, p.devise)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {p.moyen}
                    </TableCell>
                    <TableCell className="text-center text-sm">
                      <span
                        className={`px-2 py-1 rounded text-xs font-medium ${
                          p.statut === "annule"
                            ? "bg-destructive/10 text-destructive"
                            : "bg-emerald/10 text-emerald-700"
                        }`}
                      >
                        {p.statut === "annule" ? "Annulé" : "Valide"}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">
                      {p.confirmeParNom || p.confirmePar}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {p.siteNom}
                    </TableCell>
                    <TableCell className="text-sm">
                      {p.inscriptionNom} – {p.formationTitre}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(p.createdAt).toLocaleDateString("fr-FR")}
                    </TableCell>
                    <TableCell className="text-right text-sm">
                      {p.statut === "valide" && !annulLoading.has(p.id) ? (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleAnnuler(p.id)}
                          className="text-xs"
                        >
                          Annuler
                        </Button>
                      ) : annulLoading.has(p.id) ? (
                        <Button size="sm" disabled className="text-xs">
                          …
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Déjà annulé
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
