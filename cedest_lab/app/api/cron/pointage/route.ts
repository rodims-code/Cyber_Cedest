import { NextResponse } from "next/server";

import {
  closeDuePointages,
  sendPointageReminders,
} from "@/features/pointage/auto-close";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET n'est pas configuré." },
      { status: 503 }
    );
  }

  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  try {
    const closed = await closeDuePointages();
    let reminders = 0;
    let remindersError: string | undefined;
    try {
      reminders = await sendPointageReminders();
    } catch (error) {
      console.error("Envoi des rappels de pointage échoué:", error);
      remindersError = error instanceof Error ? error.message : "Rappels échoués.";
    }
    return NextResponse.json({ closed, reminders, remindersError });
  } catch (error) {
    console.error("Erreur de la tâche planifiée de pointage:", error);
    return NextResponse.json(
      { error: "La tâche de pointage n'a pas pu se terminer." },
      { status: 500 }
    );
  }
}
