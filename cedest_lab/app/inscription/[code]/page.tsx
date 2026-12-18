import { notFound } from "next/navigation";

import { getInscriptionParCode } from "@/features/formations/inscriptions-queries";
import { formatMontant } from "@/lib/format";
import { getClientIpHmac } from "@/src/lib/ip-hash";
import { compterRateEvents, enregistrerRateEvent } from "@/features/formations/inscriptions-queries";
import { siteConfig } from "@/config/site";
import { buildWhatsAppLink } from "@/src/lib/whatsapp";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function InscriptionPage({
  params,
}: {
  params: { code: string };
}) {
  const inscription = await getInscriptionParCode(params.code);

  if (!inscription) {
    notFound();
  }

  // Limite d'affichage par ip_hash (30 par heure).
  const ipHash = await getClientIpHmac();
  const count = await compterRateEvents("inscription_view", ipHash, 60);
  if (count >= 30) {
    return (
      <div className="p-8 text-center">
        <h1>Trop de consultations</h1>
        <p>Réessayez plus tard.</p>
      </div>
    );
  }
  await enregistrerRateEvent("inscription_view", ipHash);

  const expire = new Date(inscription.expireAt);
  const now = new Date();
  const expirée = expire.getTime() <= now.getTime();

  const prix = inscription.prixCents
    ? formatMontant(inscription.prixCents, "USD")
    : null;

  const whatsappMessage = `Bonjour Cyber Cedest, je possède le code d'inscription ${inscription.code} pour la formation "${inscription.titre}". Je souhaite passer au comptoir pour effectuer le paiement.`;
  const whatsappLink = buildWhatsAppLink(siteConfig.whatsappNumber, whatsappMessage);

  return (
    <div className="min-h-screen bg-background">
      <main className="max-w-2xl mx-auto p-6 sm:p-10">
        <h1 className="text-2xl font-bold mb-2">Votre inscription</h1>
        <p className="text-sm text-muted-foreground mb-6">
          Présentez-vous au comptoir de Cyber Cedest avec ce code pour payer et finaliser votre inscription.
        </p>

        <div className="rounded-xl border bg-card p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg font-semibold">{inscription.nom}</h2>
              <p className="text-sm text-muted-foreground">
                {inscription.titre}
              </p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-mono font-bold tracking-tighter">
                {inscription.code}
              </div>
              <p className="text-xs text-muted-foreground">Code d'inscription</p>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <dt className="text-muted-foreground">Formation</dt>
            <dd className="font-medium">{inscription.titre}</dd>

            <dt className="text-muted-foreground">Mode</dt>
            <dd className="font-medium">
              {inscription.modeChoisi === "presentiel" ? "Présentiel" : "En ligne"}
            </dd>

            <dt className="text-muted-foreground">Prix</dt>
            <dd className="font-medium">
              {prix ? `${prix} à payer au comptoir` : "Tarif sur demande"}
            </dd>

            <dt className="text-muted-foreground">Statut</dt>
            <dd className={`font-medium ${expirée ? "text-destructive" : "text-emerald-600"}`}>
              {expirée ? "Expirée" : "En attente de paiement"}
            </dd>

            <dt className="text-muted-foreground">Date limite</dt>
            <dd className="font-medium">
              {expire.toLocaleDateString("fr-FR", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </dd>

            <dt className="text-muted-foreground">Lieu</dt>
            <dd className="font-medium">
              Cyber Cedest – {siteConfig.sites.map((s) => s.nom).join(" / ")}
            </dd>
          </dl>

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center justify-center rounded-lg border border-input bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted hover:text-primary-foreground w-full sm:w-auto"
            >
              Imprimer cette fiche
            </button>
            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-lg border border-transparent bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 w-full sm:w-auto"
            >
              Envoyer sur WhatsApp
            </a>
          </div>

          {expirée && (
            <div className="mt-4 p-3 rounded bg-destructive/10 text-destructive text-sm">
              Ce code a expiré. Une nouvelle inscription est nécessaire.
            </div>
          )}
        </div>

        <p className="mt-6 text-xs text-muted-foreground">
          Adresses : {siteConfig.sites.map((s) => s.nom).join(" et ")} – Kinshasa,
          RDC. Conservez ce code : il vous sera demandé au comptoir.
        </p>
      </main>
    </div>
  );
}
