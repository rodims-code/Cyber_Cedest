"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircleIcon, Clock3Icon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  markAutoPointageSeenAction,
  requestPointageCorrectionAction,
  validatePointageAction,
  type PunchState,
} from "@/features/pointage/actions";
import type { PointageToReview } from "@/features/pointage/queries";
import { formatDateCourteIso } from "@/lib/time";
import { toast } from "sonner";

function timeInKinshasa(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Kinshasa",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

function ReviewForm({ pointage }: { pointage: PointageToReview }) {
  const router = useRouter();
  const [state, formAction, pending] = React.useActionState<PunchState, FormData>(
    async (_previous, formData) => validatePointageAction(formData),
    {}
  );

  React.useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Pointage validé.");
      router.refresh();
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [router, state.error, state.message, state.ok]);

  return (
    <form action={formAction} className="space-y-3 rounded-lg border p-3">
      <input type="hidden" name="id" value={pointage.id} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs text-muted-foreground">
          <span className="block">Arrivée</span>
          <Input
            type="time"
            name="arrivee"
            required
            defaultValue={timeInKinshasa(pointage.arriveeIso)}
            disabled={pending}
          />
        </label>
        <label className="space-y-1 text-xs text-muted-foreground">
          <span className="block">Départ</span>
          <Input
            type="time"
            name="depart"
            required
            defaultValue={pointage.departIso ? timeInKinshasa(pointage.departIso) : ""}
            disabled={pending}
          />
        </label>
      </div>
      <Input
        name="motif"
        maxLength={500}
        placeholder="Motif de correction (facultatif)"
        disabled={pending}
      />
      <Button type="submit" disabled={pending}>
        {pending ? "Validation…" : "Valider les heures"}
      </Button>
    </form>
  );
}

export function PointageReviewList({
  pointages,
}: {
  pointages: PointageToReview[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock3Icon className="size-4 text-primary" aria-hidden />
          Heures à vérifier
        </CardTitle>
        <CardDescription>
          Les heures ne sont comptabilisées qu&apos;après validation du gérant.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {pointages.length === 0 ? (
          <p className="rounded-lg border border-dashed px-4 py-6 text-sm text-muted-foreground">
            Aucun pointage en attente de validation.
          </p>
        ) : (
          pointages.map((pointage) => (
            <article key={pointage.id} className="space-y-3 rounded-xl border p-4">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="font-medium">{pointage.employe}</h3>
                  <p className="text-sm text-muted-foreground">
                    {pointage.siteNom} · {formatDateCourteIso(pointage.date)}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
                  <AlertCircleIcon className="size-3.5" aria-hidden />
                  {pointage.doublon
                    ? "Doublon à exclure"
                    : pointage.departAuto
                      ? "Départ automatique"
                      : "Correction demandée"}
                </span>
                {pointage.departAuto && (
                  <p className="text-xs text-muted-foreground">
                    {pointage.autoVu
                      ? "L'employé a vu le départ automatique."
                      : "Pas encore vu par l'employé."}
                  </p>
                )}
              </div>
              {pointage.motifCorrection && (
                <p className="text-sm text-muted-foreground">
                  Motif : {pointage.motifCorrection}
                </p>
              )}
              <ReviewForm pointage={pointage} />
            </article>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function AutoCloseAcknowledgement({
  pointageId,
  seen,
}: {
  pointageId: number;
  seen: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  if (seen) {
    return (
      <span className="block text-xs text-muted-foreground">
        Marqué comme vu
      </span>
    );
  }

  return (
    <form
      action={(formData) => {
        startTransition(async () => {
          const result = await markAutoPointageSeenAction(formData);
          if (result.ok) {
            toast.success(result.message ?? "Départ marqué comme vu.");
            router.refresh();
          } else {
            toast.error(result.error ?? "Impossible de marquer le départ.");
          }
        });
      }}
      className="mt-1"
    >
      <input type="hidden" name="id" value={pointageId} />
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        {pending ? "Enregistrement…" : "J'ai vu"}
      </Button>
    </form>
  );
}

export function CorrectionRequestForm({ pointageId }: { pointageId: number }) {
  const router = useRouter();
  const [motif, setMotif] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await requestPointageCorrectionAction(formData);
      if (result.ok) {
        toast.success(result.message ?? "Demande envoyée.");
        setMotif("");
        router.refresh();
      } else {
        toast.error(result.error ?? "La demande n'a pas pu être envoyée.");
      }
    });
  };

  return (
    <form onSubmit={submit} className="mt-2 flex flex-col gap-2 sm:flex-row">
      <input type="hidden" name="id" value={pointageId} />
      <Input
        name="motif"
        value={motif}
        onChange={(event) => setMotif(event.target.value)}
        minLength={5}
        maxLength={500}
        required
        placeholder="Motif d'une demande de correction"
        disabled={pending}
        className="sm:flex-1"
      />
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Envoi…" : "Demander correction"}
      </Button>
    </form>
  );
}
