import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  formaterNumero,
  prochainNumero,
  dernierNumeroEmis,
  trouverConflit,
  verifierCheauchement,
  plageLot,
  parserPlages,
  QUANTITE_MAX_PAR_LOT,
  decouperEnPlanches,
} from "./numbering";

interface JetonLot {
  id: number;
  clientId: number;
  clientNom: string;
  clientSousTitre: string;
  clientTelephone: string | null;
  tarifCourant: number;
  tarifGroupe: number;
  deviseTarif: string;
  montantCharge: number | null;
  deviseCharge: string;
  penalitePerte: number;
  devisePenalite: string;
  numeroDebut: number;
  quantite: number;
  gradient: string;
  creePar: string;
  createdAt: Date;
}

function lot(
  numeroDebut: number,
  quantite: number,
  overrides: Partial<JetonLot> = {}
): JetonLot {
  return {
    id: 1,
    clientId: 1,
    clientNom: "Client test",
    clientSousTitre: "CHARGE TELEPHONE & POWER",
    clientTelephone: null,
    tarifCourant: 500,
    tarifGroupe: 1000,
    deviseTarif: "CDF",
    montantCharge: null,
    deviseCharge: "CDF",
    penalitePerte: 5,
    devisePenalite: "USD",
    numeroDebut,
    quantite,
    gradient: "ambre",
    creePar: "user-1",
    createdAt: new Date(),
    ...overrides,
  } as JetonLot;
}

describe("formaterNumero", () => {
  it("remplit avec des zéros jusqu’à 3 chiffres", () => {
    assert.equal(formaterNumero(7), "007");
    assert.equal(formaterNumero(37), "037");
    assert.equal(formaterNumero(100), "100");
    assert.equal(formaterNumero(1000), "1000");
  });
});

describe("decouperEnPlanches", () => {
  it("découpe les listes en groupes de 18 sans planche vide", () => {
    const tailles = (quantite: number) =>
      decouperEnPlanches(Array.from({ length: quantite }, (_, index) => index))
        .map((planche) => planche.length);

    assert.deepEqual(tailles(0), []);
    assert.deepEqual(tailles(1), [1]);
    assert.deepEqual(tailles(18), [18]);
    assert.deepEqual(tailles(19), [18, 1]);
    assert.deepEqual(tailles(36), [18, 18]);
    assert.deepEqual(tailles(100), [18, 18, 18, 18, 18, 10]);
  });
});

describe("dernierNumeroEmis / prochainNumero", () => {
  it("retourne 1 quand il n’y a aucun lot", () => {
    assert.equal(prochainNumero([], 1), 1);
  });

  it("retourne le dernier numéro émis + 1", () => {
    const lots = [lot(1, 10)]; // 1 à 10
    assert.equal(dernierNumeroEmis(lots, 1), 10);
    assert.equal(prochainNumero(lots, 1), 11);
  });

  it("ignore les lots d’un autre client", () => {
    const lots = [lot(1, 10, { clientId: 2 })];
    assert.equal(prochainNumero(lots, 1), 1);
  });

  it("prend le maximum sur plusieurs lots du même client", () => {
    const lots = [lot(1, 5), lot(20, 3)]; // 1-5 et 20-22
    assert.equal(dernierNumeroEmis(lots, 1), 22);
    assert.equal(prochainNumero(lots, 1), 23);
  });
});

describe("plageLot", () => {
  it("calcule la borne fin incluse", () => {
    assert.deepEqual(plageLot(lot(5, 3)), { debut: 5, fin: 7 });
  });
});

describe("trouverConflit / verifierCheauchement", () => {
  const lots = [lot(10, 5)]; // 10 à 14

  it("ne détecte pas de conflit hors plage", () => {
    assert.equal(trouverConflit(lots, 1, 1, 9), undefined);
    assert.equal(trouverConflit(lots, 1, 15, 20), undefined);
    assert.equal(verifierCheauchement(lots, 1, 1, 9), undefined);
  });

  it("détecte un chevauchement partiel ou total", () => {
    assert.equal(trouverConflit(lots, 1, 5, 12)?.id, 1);
    assert.equal(trouverConflit(lots, 1, 10, 14)?.id, 1);
    assert.equal(trouverConflit(lots, 1, 12, 20)?.id, 1);
    assert.equal(trouverConflit(lots, 1, 11, 11)?.id, 1);
  });

  it("ignore les lots d’un autre client", () => {
    const autres = [lot(10, 5, { clientId: 2 })];
    assert.equal(trouverConflit(autres, 1, 10, 14), undefined);
  });

  it("retourne un message descriptif en cas de conflit", () => {
    const msg = verifierCheauchement(lots, 1, 12, 20);
    assert.ok(msg);
    assert.ok(msg.includes("10"));
    assert.ok(msg.includes("14"));
  });
});

describe("parserPlages", () => {
  it("parse un numéro simple", () => {
    assert.deepEqual(parserPlages("7"), [7]);
  });

  it("parse plusieurs numéros et plages", () => {
    assert.deepEqual(parserPlages("41, 43, 50-52"), [41, 43, 50, 51, 52]);
    assert.deepEqual(parserPlages("1-3, 5"), [1, 2, 3, 5]);
  });

  it("dédoublonne et trie", () => {
    assert.deepEqual(parserPlages("5, 3, 3, 1-2, 2"), [1, 2, 3, 5]);
  });

  it("rejette les saisies invalides", () => {
    assert.equal(parserPlages(""), undefined);
    assert.equal(parserPlages("   "), undefined);
    assert.equal(parserPlages("abc"), undefined);
    assert.equal(parserPlages("5-2"), undefined); // debut > fin
    assert.equal(parserPlages("0"), undefined); // < 1
    assert.equal(parserPlages("-3"), undefined);
  });
});

describe("QUANTITE_MAX_PAR_LOT", () => {
  it("est fixée à 500", () => {
    assert.equal(QUANTITE_MAX_PAR_LOT, 500);
  });
});
