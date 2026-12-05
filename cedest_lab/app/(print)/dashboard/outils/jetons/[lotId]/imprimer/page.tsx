import { notFound } from "next/navigation";

import { requireRole } from "@/lib/session";
import { getJetonLotById } from "@/src/features/jetons/queries";
import { PlanchePrint } from "./components/planche-print";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ lotId: string }>;
  searchParams: Promise<{ numeros?: string }>;
}) {
  await requireRole(["gerant", "operateur"]);

  const { lotId } = await params;
  const { numeros } = await searchParams;

  const lot = await getJetonLotById(Number(lotId));
  if (!lot) {
    notFound();
  }

  return <PlanchePrint lot={lot} numerosFromUrl={numeros ?? null} />;
}
