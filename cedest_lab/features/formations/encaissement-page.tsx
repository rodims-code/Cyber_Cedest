"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { formatMontant } from "@/lib/format";
import { confirmerPaiement } from "@/features/formations/paiement-action";
import {
  rechercherInscriptionsAction,
  mesPaiementsDuJourAction,
} from "@/features/formations/actions";
import type { Role } from "@/lib/permissions";

type InscriptionResult = {
  id: number;
  code: string;
  formationId: number;
  nom: string;
  telephone: string;
  modeChoisi: string;
  statut: string;
  expireAt: Date;
  titre: string | null;
  prixCents: number | null;
  publiee: boolean | null;
  createdAt?: Date;
};

type PaiementDuJour = {
  id: number;
  montantCents: number;
  devise: string;
  moyen: string;
  referenceMobile: string | null;
  recuNumero: string;
  statut: string;
  createdAt: Date;
  nom: string;
  titre: string;
};

export function EncaissementPage({ role }: { role: Role }) {
  const [searchMode, setSearchMode] = useState<"code" | "nom">("code");
  const [searchTerm, setSearchTerm] = useState("");
  const [results, setResults] = useState<InscriptionResult[]>([]);
  const [selected, setSelected] = useState<InscriptionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [paiementsDuJour, setPaiementsDuJour] = useState<PaiementDuJour[]>([]);
  const [todayTotals, setTodayTotals] = useState<Record<string, number>>({});

  const [moyen, setMoyen] = useState<"especes" | "mpesa" | "airtel" | "orange">("especes");
  const [referenceMobile, setReferenceMobile] = useState("");
  const [confirme, setConfirme] = useState(false);

  const search = useCallback(async () => {
    if (!searchTerm.trim()) {
      setError("");
      setResults([]);
      setSelected(null);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await rechercherInscriptionsAction({
        terme: searchTerm.trim(),
        mode: searchMode,
      });
      if (result.ok) {
        setResults(result.resultats ?? []);
        if (result.resultats?.length === 1) {
          setSelected(result.resultats[0]);
        } else {
          setSelected(null);
        }
        if (result.error) setError(result.error);
      } else {
        setError(result.error ?? "Erreur lors de la recherche.");
        setResults([]);
        setSelected(null);
      }
    } catch {
      setError("Erreur lors de la recherche.");
    } finally {
      setLoading(false);
    }
  }, [searchTerm, searchMode]);

  useEffect(() => {
    search();
  }, [searchTerm, searchMode, search]);

  const loadPaiementsDuJour = useCallback(async () => {
    const result = await mesPaiementsDuJourAction();
    if (result.ok) {
      setPaiementsDuJour(result.paiements ?? []);
      setTodayTotals(result.totaux ?? {});
    }
  }, []);

  useEffect(() => {
    loadPaiementsDuJour();
  }, [loadPaiementsDuJour]);

  const handleConfirm = async () => {
    if (!selected) return;
    if (!confirme) {
      setError("Cochez la confirmation explicite avant de valider.");
      return;
    }
    setConfirmLoading(true);
    setError("");
    try {
      const result = await confirmerPaiement({
        inscriptionId: selected.id,
        moyen,
        referenceMobile: referenceMobile.trim() || undefined,
        confirmer: true,
      });
      if (result.ok) {
        toast.success(
          `Paiement confirmé. Reçu ${result.recuNumero}. ${
            result.codeActivation
              ? `Code d'activation : ${result.codeActivation} (à afficher une seule fois)`
              : ""
          }`
        );
        setSelected(null);
        setConfirme(false);
        setReferenceMobile("");
        loadPaiementsDuJour();
      } else {
        setError(result.error ?? "Échec du paiement.");
      }
    } catch {
      setError("Erreur lors de la confirmation du paiement.");
    } finally {
      setConfirmLoading(false);
    }
  };

  const isExpired = (statut: string, expireAt: Date | null): boolean => {
    if (statut === "payee") return false;
    if (statut === "expiree" || statut === "annulee") return true;
    if (!expireAt) return true;
    return new Date(expireAt).getTime() <= Date.now();
  };

  const canPay = (insc: InscriptionResult): boolean =>
    insc.statut === "en_attente" &&
    !isExpired(insc.statut, insc.expireAt) &&
    insc.prixCents !== null;

  const prixAffiche = selected?.prixCents
    ? formatMontant(selected.prixCents, "USD")
    : null;

  const moyennesLabel: Record<string, string> = {
    especes: "Espèces",
    mpesa: "M-Pesa",
    airtel: "Airtel Money",
    orange: "Orange Money",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Encaisser une formation</h1>
          <p className="text-sm text-muted-foreground">
            Recherchez une inscription par code ou nom/téléphone, puis confirmez le paiement.
          </p>
        </div>
      </div>

      {/* Recherche */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
          <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Rechercher une inscription
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={searchMode === "code" ? "default" : "outline"}
              onClick={() => setSearchMode("code")}
            >
              Par code
            </Button>
            <Button
              size="sm"
              variant={searchMode === "nom" ? "default" : "outline"}
              onClick={() => setSearchMode("nom")}
            >
              Par nom / téléphone
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder={
                  searchMode === "code" ? "Code F-XXXX-XX" : "Nom ou téléphone"
                }
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Button onClick={search} disabled={loading} className="w-full sm:w-auto">
              {loading ? "Recherche…" : "Rechercher"}
            </Button>
          </div>
          {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>

      {/* Résultats */}
      {results.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {results.map((insc) => {
            const expirée = isExpired(insc.statut, insc.expireAt);
            const alreadyPayed = insc.statut === "payee";
            return (
              <Card
                key={insc.id}
                className={`border-l-4 ${
                  canPay(insc)
                    ? "border-emerald-500"
                    : expirée || alreadyPayed
                      ? "border-destructive"
                      : "border-muted"
                }`}
              >
                <CardHeader>
                  <CardTitle>{insc.titre || "Formation"}</CardTitle>
                  <CardDescription>{insc.nom}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Code : <span className="font-mono">{insc.code}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Mode :{" "}
                    {insc.modeChoisi === "presentiel" ? "Présentiel" : "En ligne"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Téléphone : {insc.telephone}
                  </p>
                  <p className="text-xs font-medium">
                    Prix : {selected?.prixCents ? formatMontant(selected.prixCents, "USD") : "Tarif sur demande"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Date limite : {new Date(insc.expireAt).toLocaleDateString("fr-FR")}
                  </p>
                  <p className="text-xs font-medium">
                    Statut :{" "}
                    <span
                      className={
                        insc.statut === "payee"
                          ? "text-emerald-600"
                          : expirée
                            ? "text-destructive"
                            : "text-muted-foreground"
                      }
                    >
                      {insc.statut === "payee"
                        ? "Payée"
                        : expirée
                          ? "Expirée"
                          : insc.statut === "annulee"
                            ? "Annulée"
                            : "En attente"}
                    </span>
                  </p>
                  {canPay(insc) && (
                    <Button
                      onClick={() => setSelected(insc)}
                      size="sm"
                      className="w-full"
                    >
                      Sélectionner pour encaisser
                    </Button>
                  )}
                  {!canPay(insc) && !alreadyPayed && !expirée && (
                    <Button size="sm" variant="outline" disabled>
                      Pas de prix fixé
                    </Button>
                  )}
                  {expirée && (
                    <Button size="sm" variant="destructive">Expirée</Button>
                  )}
                  {alreadyPayed && (
                    <Button size="sm" variant="outline">Déjà payée</Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Formulaire d'encaissement */}
      {selected && (
        <Card className="overflow-hidden border-l-4 border-l-primary">
          <CardHeader>
            <CardTitle>Confirmer le paiement</CardTitle>
            <CardDescription>{selected.nom} – {selected.titre || "Formation"}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <span className="text-muted-foreground">Formation</span>
                <p className="font-medium">{selected.titre || "—"}</p>
              </div>
              <div className="space-y-1">
                <span className="text-muted-foreground">Prix fixé</span>
                <p className="font-medium">{prixAffiche || "—"}</p>
              </div>
              <div className="space-y-1">
                <span className="text-muted-foreground">Mode</span>
                <p className="font-medium">
                  {selected.modeChoisi === "presentiel" ? "Présentiel" : "En ligne"}
                </p>
              </div>
              <div className="space-y-1">
                <span className="text-muted-foreground">Date limite</span>
                <p className="font-medium">
                  {new Date(selected.expireAt).toLocaleDateString("fr-FR")}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Moyen de paiement
              </span>
              <div className="flex gap-3">
                <label
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors",
                    moyen === "especes"
                      ? "bg-primary border-primary text-primary-foreground"
                      : "bg-background border-input hover:bg-muted"
                  )}
                >
                  <input
                    type="radio"
                    checked={moyen === "especes"}
                    onChange={() => setMoyen("especes")}
                    className="accent-primary"
                  />
                  Espèces
                </label>
                <label
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors",
                    moyen === "mpesa"
                      ? "bg-primary border-primary text-primary-foreground"
                      : "bg-background border-input hover:bg-muted"
                  )}
                >
                  <input
                    type="radio"
                    checked={moyen === "mpesa"}
                    onChange={() => setMoyen("mpesa")}
                    className="accent-primary"
                  />
                  M-Pesa
                </label>
                <label
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors",
                    moyen === "airtel"
                      ? "bg-primary border-primary text-primary-foreground"
                      : "bg-background border-input hover:bg-muted"
                  )}
                >
                  <input
                    type="radio"
                    checked={moyen === "airtel"}
                    onChange={() => setMoyen("airtel")}
                    className="accent-primary"
                  />
                  Airtel Money
                </label>
                <label
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors",
                    moyen === "orange"
                      ? "bg-primary border-primary text-primary-foreground"
                      : "bg-background border-input hover:bg-muted"
                  )}
                >
                  <input
                    type="radio"
                    checked={moyen === "orange"}
                    onChange={() => setMoyen("orange")}
                    className="accent-primary"
                  />
                  Orange Money
                </label>
              </div>
            </div>

            {(moyen === "mpesa" ||
              moyen === "airtel" ||
              moyen === "orange") && (
              <div className="space-y-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Référence de transaction
                </span>
                <Input
                  value={referenceMobile}
                  onChange={(e) => setReferenceMobile(e.target.value)}
                  placeholder="Référence Mobile Money"
                />
              </div>
            )}

            <div className="bg-muted/50 rounded-lg p-3 space-y-1">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={confirme}
                  onChange={(e) => setConfirme(e.target.checked)}
                  className="accent-primary"
                />
                <label className="text-sm">
                  J’ai bien reçu {prixAffiche ?? formatMontant(selected.prixCents ?? 0, "USD")}
                  {moyen !== "especes" && referenceMobile.trim() && ` (réf. ${referenceMobile})`}
                </label>
              </div>
              <p className="text-xs text-muted-foreground">
                Le montant est celui fixé par la formation. Il ne peut pas être modifié.
              </p>
            </div>

            <Button
              onClick={handleConfirm}
              disabled={confirmLoading || !confirme || !canPay(selected!)}
              className="w-full"
            >
              {confirmLoading ? "Confirmation…" : `Confirmer le paiement de ${prixAffiche ?? "—"}`}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Mes confirmations du jour */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
          <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Mes confirmations du jour
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          {paiementsDuJour.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucun paiement confirmé aujourd’hui.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="text-muted-foreground border-b">
                    <th className="pb-3">Heure</th>
                    <th className="pb-3">Nom</th>
                    <th className="pb-3">Formation</th>
                    <th className="pb-3 text-right">Montant</th>
                    <th className="pb-3">Moyen</th>
                    <th className="pb-3">Reçu</th>
                  </tr>
                </thead>
                <tbody>
                  {paiementsDuJour.map((p) => (
                    <tr key={p.id} className="border-b">
                      <td className="py-3">{new Date(p.createdAt).toLocaleTimeString("fr-FR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}</td>
                      <td className="py-3">{p.nom}</td>
                      <td className="py-3">{p.titre}</td>
                      <td className="py-3 text-right font-medium">
                        {formatMontant(p.montantCents, p.devise as "USD" | "CDF")}
                      </td>
                      <td className="py-3">{moyennesLabel[p.moyen]}</td>
                      <td className="py-3 font-mono">{p.recuNumero}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
        <CardContent className="p-4 pt-0 border-t">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs text-muted-foreground">Total du jour</p>
              <p className="font-medium">
                {Object.values(todayTotals).reduce((a, b) => a + b, 0) > 0
                  ? formatMontant(Object.values(todayTotals).reduce((a, b) => a + b, 0), "USD")
                  : "0,00 USD"}
              </p>
            </div>
            <div className="flex gap-2">
              {Object.entries(todayTotals).map(([moyenKey, total]) => (
                <span key={moyenKey} className="text-xs text-muted-foreground">
                  {moyennesLabel[moyenKey]}: {formatMontant(total, "USD")}
                </span>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function cn(...classes: (string | undefined | null | boolean)[]): string {
  return classes.filter(Boolean).join(" ");
}
