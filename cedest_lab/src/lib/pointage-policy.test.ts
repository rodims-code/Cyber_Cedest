import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isWithinSiteHours,
  shouldAutoClosePointage,
  validateSiteHours,
} from "./pointage-policy";
import { getScheduledClosingTime } from "./time";

describe("pointage schedule policy", () => {
  it("uses the next Kinshasa day when a site closes after midnight", () => {
    assert.equal(
      getScheduledClosingTime("2026-12-05", "08:00", "02:00").toISOString(),
      "2026-12-06T01:00:00.000Z"
    );
  });

  it("allows punch-in at opening and blocks it at closing", () => {
    const hours = { openingTime: "08:00", closingTime: "18:00" };
    assert.equal(
      isWithinSiteHours(
        new Date("2026-12-05T07:00:00.000Z"),
        "2026-12-05",
        hours
      ),
      true
    );
    assert.equal(
      isWithinSiteHours(
        new Date("2026-12-05T17:00:00.000Z"),
        "2026-12-05",
        hours
      ),
      false
    );
  });

  it("auto-closes only after the configured closing instant", () => {
    const pointage = {
      arrivee: new Date("2026-12-05T07:00:00.000Z"),
      dateIso: "2026-12-05",
      openingTime: "08:00",
      closingTime: "18:00",
    };

    assert.equal(
      shouldAutoClosePointage({
        ...pointage,
        now: new Date("2026-12-05T16:59:59.999Z"),
      }),
      false
    );
    assert.equal(
      shouldAutoClosePointage({
        ...pointage,
        now: new Date("2026-12-05T17:00:00.000Z"),
      }),
      true
    );
  });

  it("flags an open pointage that started after the scheduled closing time", () => {
    assert.equal(
      shouldAutoClosePointage({
        arrivee: new Date("2026-12-05T18:30:00.000Z"),
        now: new Date("2026-12-05T19:00:00.000Z"),
        dateIso: "2026-12-05",
        openingTime: "08:00",
        closingTime: "18:00",
      }),
      true
    );
  });

  it("rejects invalid and equal opening/closing times", () => {
    assert.match(validateSiteHours("25:00", "18:00") ?? "", /HH:mm/);
    assert.match(validateSiteHours("08:00", "08:00") ?? "", /même heure/);
    assert.equal(validateSiteHours("08:00", "18:00"), null);
  });
});
