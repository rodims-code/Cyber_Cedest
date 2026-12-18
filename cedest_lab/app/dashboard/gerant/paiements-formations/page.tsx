import { requireRole } from "@/lib/session";
import { PaiementsFormationsClient } from "./client";

export const dynamic = "force-dynamic";

export default async function Page() {
  await requireRole(["gerant"]);
  return <PaiementsFormationsClient />;
}
