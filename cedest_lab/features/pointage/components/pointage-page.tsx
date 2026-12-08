import { getCurrentSite } from "@/lib/current-site";
import { requireRole } from "@/lib/session";
import { assurerPointagesAJour } from "@/features/pointage/auto-close";
import { getKinshasaWeekStartIso } from "@/lib/time";
import {
  getMyHoursSummary,
  getMyPointages,
  getPointagesDuJour,
  getPointagesToReview,
  getPunchContextForUser,
} from "@/features/pointage/queries";
import { PunchCard } from "@/features/pointage/components/punch-card";
import {
  PersonalPointageView,
  PointageView,
} from "@/features/pointage/components/pointage-view";
import { PointageReviewList } from "@/features/pointage/components/pointage-review";

export async function PointagePage({
  role,
}: {
  role: "gerant" | "operateur" | "technicien";
}) {
  const session = await requireRole([role]);
  await assurerPointagesAJour();

  const punchContext = await getPunchContextForUser(session.user.id, role);
  const punchCard = <PunchCard {...punchContext} />;

  if (role === "gerant") {
    const currentSite = await getCurrentSite();
    const [data, pointagesToReview] = await Promise.all([
      getPointagesDuJour(currentSite.isAll ? null : currentSite.id),
      getPointagesToReview(),
    ]);

    return (
      <div className="mx-auto w-full max-w-6xl space-y-6">
        {punchCard}
        <PointageView data={data} />
        <PointageReviewList pointages={pointagesToReview} />
      </div>
    );
  }

  const [myPointages, hours] = await Promise.all([
    getMyPointages(session.user.id),
    getMyHoursSummary(session.user.id, getKinshasaWeekStartIso()),
  ]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      {punchCard}
      <PersonalPointageView
        pointages={myPointages}
        weekHours={hours.weekHours}
        monthHours={hours.monthHours}
      />
    </div>
  );
}
