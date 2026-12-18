import { requireRole } from "@/lib/session";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ElevePage() {
  const { role } = await requireRole(["eleve", "gerant"]);
  if (role === "gerant") {
    redirect("/dashboard/gerant");
  }
  redirect("/dashboard/eleve/formations");
}
