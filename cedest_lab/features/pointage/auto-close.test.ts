import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  doitFermerAuto,
  departAutoPour,
  HEURE_CLOTURE_AUTO,
  HEURE_DEPART_AUTO,
} from "../../src/lib/pointage-policy";

/** 2026-12-05 à 08:00 Kinshasa (= 07:00 UTC). */
const arrivee08 = new Date("2026-12-05T07:00:00.000Z");
/** 2026-12-05 à 20:00 Kinshasa (= 19:00 UTC). */
const arrivee20 = new Date("2026-12-05T19:00:00.000Z");
/** 2026-12-04 à 08:00 Kinshasa (veille). */
const arriveeVeille = new Date("2026-12-04T07:00:00.000Z");

describe("constantes", () => {
  it("clôture à 23:00 et départ à 19:30 par défaut", () => {
    assert.equal(HEURE_CLOTURE_AUTO, "23:00");
    assert.equal(HEURE_DEPART_AUTO, "19:30");
  });
});

describe("doitFermerAuto", () => {
  it("arrivée 08:00, appel à 23:05 même jour → clôture", () => {
    const now = new Date("2026-12-05T22:05:00.000Z"); // 23:05 Kinshasa
    assert.equal(
      doitFermerAuto({ arrivee: arrivee08, now, dateIso: "2026-12-05" }),
      true
    );
  });

  it("arrivée 08:00, appel à 10:00 même jour → pas de clôture", () => {
    const now = new Date("2026-12-05T09:00:00.000Z"); // 10:00 Kinshasa
    assert.equal(
      doitFermerAuto({ arrivee: arrivee08, now, dateIso: "2026-12-05" }),
      false
    );
  });

  it("arrivée de la veille, appel le lendemain 07:00 → clôture (jour passé)", () => {
    const now = new Date("2026-12-05T06:00:00.000Z"); // 07:00 Kinshasa
    assert.equal(
      doitFermerAuto({
        arrivee: arriveeVeille,
        now,
        dateIso: "2026-12-04",
      }),
      true
    );
  });

  it("arrivée prévue demain → pas de clôture", () => {
    const now = new Date("2026-12-05T06:00:00.000Z");
    assert.equal(
      doitFermerAuto({ arrivee: arrivee08, now, dateIso: "2026-12-06" }),
      false
    );
  });
});

describe("departAutoPour", () => {
  it("arrivée 08:00 → départ 19:30 du même jour", () => {
    const depart = departAutoPour({ arrivee: arrivee08, dateIso: "2026-12-05" });
    // 19:30 Kinshasa = 18:30 UTC
    assert.equal(depart.toISOString(), "2026-12-05T18:30:00.000Z");
  });

  it("arrivée 20:00 → départ = l'arrivée", () => {
    const depart = departAutoPour({ arrivee: arrivee20, dateIso: "2026-12-05" });
    assert.equal(depart.toISOString(), arrivee20.toISOString());
  });

  it("arrivée de la veille → départ 19:30 de la veille", () => {
    const depart = departAutoPour({
      arrivee: arriveeVeille,
      dateIso: "2026-12-04",
    });
    assert.equal(depart.toISOString(), "2026-12-04T18:30:00.000Z");
  });
});
