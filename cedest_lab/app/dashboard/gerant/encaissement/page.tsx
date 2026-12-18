import { requireRole } from "@/lib/session";
import { getCurrentSite } from "@/lib/current-site";
import { EncaissementPage } from "@/features/formations/encaissement-page";

export const dynamic = "force-dynamic";

export default async function Page() {
  const { role } = await requireRole(["gerant", "operateur", "technicien"]);
  const currentSite = await getCurrentSite();
  if (!currentSite.id) {
    return (
      <div className="p-8 text-center">
        <h1 className="text-xl font-bold">Encaisser une formation</h1>
        <p className="text-sm text-muted-foreground mt-2">
          Vous n’êtes affecté à aucun site. Contactez le gérant.
        </p>
      </div>
    );
  }
  return <EncaissementPage role={role} />;
}
