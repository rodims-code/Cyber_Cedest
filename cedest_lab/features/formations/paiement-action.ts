"use server";

import { confirmerPaiementAction } from "@/features/formations/actions";

export { confirmerPaiementAction as confirmerPaiement };

export type ConfirmerPaiementActionState = Awaited<
  ReturnType<typeof confirmerPaiementAction>
>;
