"use server";

import { redirect } from "next/navigation";

import { requireRole } from "@/lib/session";
import { canManageFormations } from "@/lib/permissions";
import { getAllFormations } from "@/features/formations/queries";

export async function getGerantFormationsData() {
  const session = await requireRole(["gerant"]);
  if (!canManageFormations(session.role)) {
    redirect("/dashboard/gerant");
  }
  const formations = await getAllFormations();
  return { formations, role: session.role, userId: session.user.id };
}
