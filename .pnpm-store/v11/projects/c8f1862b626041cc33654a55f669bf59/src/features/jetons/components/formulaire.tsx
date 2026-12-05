"use client";

import { useState, useTransition, useCallback } from "react";

import { genererLotAction } from "@/src/features/jetons/actions";
import {
  JETON_GRADIENTS,
  GRADIENT_PAR_DEFAUT,
  gradientParId,
  type Gradient,
} from "@/src/features/jetons/gradients";
import {
  prochainNumero,
  verifierCheauchement,
  formaterNumero,
} from "@/src/features/jetons/numbering";
import { Jeton } from "@/src/features/jetons/components/jeton-card";
import { GradientsSelector } from "@/src/features/jetons/components/gradients-selector";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PlusIcon, UserIcon, CreditCardIcon } from "lucide-react";
import type { JetonClient, JetonLot } from "@/app/db/schema";

type GenererLotState = {
  ok?: boolean;
  error?: string;
  message?: string;
  lotId?: number;
};

const MAX_APERCU = 6;
const QUANTITE_MAX = 500;

interface FormulaireProps {
  clients: JetonClient[];
  lots: JetonLot[];
}

export function FormulaireGeneration({ clients, lots }: FormulaireProps) {
  const [actionState, setActionState] = useState<GenererLotState>();
  const [isPending, startTransition] = useTransition();

  // ---- Mode : sélection ou création de client ----
  const [mode, setMode] = useState<"selection" | "creation">("selection");
  const [clientId, setClientId] = useState<string | null>(
    clients.length > 0 ? clients[0].id.toString() : null
  );

  // ---- Champs création client ----
  const [clientNom, setClientNom] = useState("");
  const [clientSousTitre, setClientSousTitre] = useState("CHARGE TELEPHONE & POWER");
  const [clientTelephone, setClientTelephone] = useState("");
  const [clientTarifCourant, setClientTarifCourant] = useState(500);
  const [clientTarifGroupe, setClientTarifGroupe] = useState(1000);
  const [clientDeviseTarif, setClientDeviseTarif] = useState<"CDF" | "USD">("CDF");
  const [clientMontantCharge, setClientMontantCharge] = useState(0);
  const [clientDeviseCharge, setClientDeviseCharge] = useState<"CDF" | "USD">("CDF");
  const [clientPenalitePerte, setClientPenalitePerte] = useState(5);
  const [clientDevisePenalite, setClientDevisePenalite] = useState<"CDF" | "USD">("USD");
  const [clientGradientDefaut, setClientGradientDefaut] = useState(GRADIENT_PAR_DEFAUT);

  // ---- Champs lot ----
  const [quantite, setQuantite] = useState(18);
  const [gradient, setGradient] = useState(GRADIENT_PAR_DEFAUT);
  const [numeroDebut, setNumeroDebut] = useState(1);

  const clientSelectionne = clients.find((c) => c.id.toString() === clientId);

  const gradientActif =
    clientSelectionne?.gradientDefaut || GRADIENT_PAR_DEFAUT;

  const numeroPropose = useCallback(() => {
    if (!clientId) return 1;
    return prochainNumero(lots, Number(clientId));
  }, [clientId, lots]);

  const overlapMessage = useCallback(() => {
    if (mode !== "selection" || !clientId) return undefined;
    const debut = Math.max(1, Math.floor(numeroDebut));
    const fin = debut + Math.max(1, Math.floor(quantite)) - 1;
    return verifierCheauchement(lots, Number(clientId), debut, fin);
  }, [mode, clientId, numeroDebut, quantite, lots]);

  const handleSubmit = () => {
    if (mode === "selection" && !clientId) return;
    const debut = Math.max(1, Math.floor(numeroDebut));
    const qte = Math.max(1, Math.floor(quantite));
    if (overlapMessage()) return;

    const payload =
      mode === "creation"
        ? {
            client: {
              nom: clientNom,
              sousTitre: clientSousTitre,
              telephone: clientTelephone || undefined,
              tarifCourant: clientTarifCourant,
              tarifGroupe: clientTarifGroupe,
              deviseTarif: clientDeviseTarif,
              montantCharge: clientMontantCharge || undefined,
              deviseCharge: clientDeviseCharge,
              penalitePerte: clientPenalitePerte,
              devisePenalite: clientDevisePenalite,
              gradientDefaut: clientGradientDefaut,
            },
            quantite: qte,
            numeroDebut: debut,
            gradient: gradient || gradientActif,
          }
        : {
            clientId,
            quantite: qte,
            numeroDebut: debut,
            gradient: gradient || gradientActif,
          };

    startTransition(async () => {
      const res = await genererLotAction(payload);
      setActionState(res);
    });
  };

  const debutAff = Math.max(1, Math.floor(numeroDebut));
  const qteAff = Math.max(1, Math.floor(quantite));
  const finAff = debutAff + qteAff - 1;

  return (
    <div className="space-y-6">
      {/* Sélection / création client */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserIcon className="size-5" aria-hidden />
            Client de jetons
          </CardTitle>
          <CardDescription>
            Sélectionnez un client existant ou créez-en un nouveau. Ses valeurs
            sont figées dans le lot à la génération.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid items-center gap-3 sm:grid-cols-4 sm:items-center">
            <Label htmlFor="jeton-client">Client</Label>
            <Select
              id="jeton-client"
              value={clientId ?? ""}
              onValueChange={(val) => setClientId(val || null)}
            >
              <SelectTrigger id="jeton-client-trigger">
                <SelectValue placeholder="Choisir un client…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Nouveau client…</SelectItem>
                <SelectItem disabled className="text-muted-foreground py-2">
                  Clients existants
                </SelectItem>
                {clients.map((c) => (
                  <SelectItem key={c.id} value={c.id.toString()}>
                    {c.nom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={() => setMode("creation")}
              variant="outline"
              size="sm"
            >
              <PlusIcon size={16} /> Nouveau client
            </Button>
          </div>

          {mode === "creation" && (
            <fieldset className="border-t pt-4 space-y-4">
              <legend className="text-sm font-semibold">Nouvelle fiche client</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Nom affiché sur le jeton</Label>
                  <Input
                    value={clientNom}
                    onChange={(e) => setClientNom(e.target.value)}
                    placeholder="SHOP FAVEUR"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Sous-titre</Label>
                  <Input
                    value={clientSousTitre}
                    onChange={(e) => setClientSousTitre(e.target.value)}
                    placeholder="CHARGE TELEPHONE & POWER"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Téléphone (optionnel)</Label>
                  <Input
                    value={clientTelephone}
                    onChange={(e) => setClientTelephone(e.target.value)}
                    placeholder="081 xxx xx xx"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Dégradé par défaut</Label>
                  <Select
                    value={clientGradientDefaut}
                    onValueChange={(v) =>
                      setClientGradientDefaut(v ?? GRADIENT_PAR_DEFAUT)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={GRADIENT_PAR_DEFAUT} />
                    </SelectTrigger>
                    <SelectContent>
                      {JETON_GRADIENTS.map((g: Gradient) => (
                        <SelectItem key={g.id} value={g.id}>
                          {g.nom}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Tarif courant</Label>
                  <Input
                    type="number"
                    value={clientTarifCourant}
                    onChange={(e) =>
                      setClientTarifCourant(Number(e.target.value) || 0)
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Tarif groupe</Label>
                  <Input
                    type="number"
                    value={clientTarifGroupe}
                    onChange={(e) =>
                      setClientTarifGroupe(Number(e.target.value) || 0)
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Devise tarifs</Label>
                  <Select
                    value={clientDeviseTarif}
                    onValueChange={(v) =>
                      setClientDeviseTarif((v ?? "CDF") as "CDF" | "USD")
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="CDF" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CDF">
                        CDF (francs congolais)
                      </SelectItem>
                      <SelectItem value="USD">
                        USD (dollars)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Montant de la charge</Label>
                  <Input
                    type="number"
                    value={clientMontantCharge}
                    onChange={(e) =>
                      setClientMontantCharge(Number(e.target.value) || 0)
                    }
                    placeholder="500"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Devise charge</Label>
                  <Select
                    value={clientDeviseCharge}
                    onValueChange={(v) =>
                      setClientDeviseCharge((v ?? "CDF") as "CDF" | "USD")
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="CDF" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CDF">CDF (francs congolais)</SelectItem>
                      <SelectItem value="USD">USD (dollars)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Pénalité perte</Label>
                  <Input
                    type="number"
                    value={clientPenalitePerte}
                    onChange={(e) =>
                      setClientPenalitePerte(Number(e.target.value) || 0)
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Devise pénalité</Label>
                  <Select
                    value={clientDevisePenalite}
                    onValueChange={(v) =>
                      setClientDevisePenalite((v ?? "USD") as "CDF" | "USD")
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="USD" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="USD">
                        USD (dollars)
                      </SelectItem>
                      <SelectItem value="CDF">
                        CDF (francs congolais)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </fieldset>
          )}
        </CardContent>
      </Card>

      {/* Génération du lot */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCardIcon className="size-5" aria-hidden />
            Nouveau lot de jetons
          </CardTitle>
          <CardDescription>
            Choisissez la quantité, le numéro de départ (proposé
            automatiquement) et le dégradé.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="space-y-1">
              <Label>Quantité</Label>
              <Input
                type="number"
                min="1"
                max={QUANTITE_MAX}
                value={quantite}
                onChange={(e) => setQuantite(Number(e.target.value) || 1)}
              />
              <p className="text-[10px] text-muted-foreground leading-none">
                Max {QUANTITE_MAX} par lot
              </p>
            </div>
            <div className="space-y-1">
              <Label>Numéro de départ</Label>
              <div className="flex items-end gap-2">
                <Input
                  type="number"
                  min="1"
                  value={numeroDebut}
                  onChange={(e) => setNumeroDebut(Number(e.target.value) || 1)}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setNumeroDebut(numeroPropose())}
                  disabled={!clientId}
                >
                  Proposé : {formaterNumero(numeroPropose())}
                </Button>
              </div>
            </div>
            <div className="space-y-1 flex sm:flex-row sm:items-end gap-3">
              <Label htmlFor="jeton-gradient">Dégradé</Label>
              <GradientsSelector
                valeur={gradient || gradientActif}
                onChange={(v) => setGradient(v)}
              />
            </div>
          </div>

          {clientId && overlapMessage() && (
            <div className="rounded-lg border border-destructive/50 bg-destructive/50 p-3 text-[11px] text-destructive">
              ⚠️ {overlapMessage()}
            </div>
          )}

          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Plage :{" "}
              <span className="font-medium">
                {formaterNumero(debutAff)} à {formaterNumero(finAff)}
              </span>
            </p>
            <Button
              disabled={
                isPending ||
                (mode === "selection" && !clientId) ||
                Boolean(overlapMessage())
              }
              onClick={handleSubmit}
            >
              {isPending ? "Génération…" : "Générer le lot"}
            </Button>
          </div>

          {actionState?.error && (
            <div className="rounded-lg border border-destructive/50 bg-destructive/50 p-3 text-[11px] text-destructive">
              {actionState.error}
            </div>
          )}
          {actionState?.message && actionState.ok && (
            <div className="rounded-lg border border-success/50 bg-success/50 p-3 text-[11px] text-success-foreground">
              {actionState.message}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Aperçu en direct */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCardIcon className="size-5" aria-hidden />
            Aperçu du jeton et de la planche
          </CardTitle>
          <CardDescription>
            Rendu fidèle à l’impression (dégradé, numéro sur fond rouge,
            bandeau perte).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {[...Array(Math.min(MAX_APERCU, qteAff))].map((_, i) => {
              const numero = debutAff + i;
              const gradientJet = gradientParId(gradient || gradientActif);
              const c = clientSelectionne;
              return (
                <Jeton
                  key={numero}
                  numero={numero}
                  clientNom={(c?.nom ?? clientNom) || "Client"}
                  sousTitre={c?.sousTitre ?? clientSousTitre}
                  tarifCourant={c?.tarifCourant ?? clientTarifCourant}
                  tarifGroupe={c?.tarifGroupe ?? clientTarifGroupe}
                  deviseTarif={c?.deviseTarif ?? clientDeviseTarif}
                  montantCharge={
                    (c?.montantCharge ?? clientMontantCharge) || undefined
                  }
                  deviseCharge={c?.deviseCharge ?? clientDeviseCharge}
                  penalitePerte={c?.penalitePerte ?? clientPenalitePerte}
                  devisePenalite={c?.devisePenalite ?? clientDevisePenalite}
                  gradient={gradientJet}
                />
              );
            })}
          </div>
          {qteAff > MAX_APERCU && (
            <p className="text-[10px] text-muted-foreground text-center">
              +{qteAff - MAX_APERCU} autre{qteAff - MAX_APERCU > 1 ? "s" : ""}
              jeton{qteAff - MAX_APERCU > 1 ? "s" : ""}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
