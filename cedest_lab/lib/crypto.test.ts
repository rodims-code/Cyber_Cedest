import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  dollarsToCents,
  centsToDollars,
  formatPrix,
  genererCodeInscription,
  estCodeInscriptionValide,
  estCodeActivationValide,
  genererNumeroRecu,
  hashCodeActivation,
  estExpirée,
} from "@/lib/crypto";

describe("formations crypto", () => {
  describe("dollarsToCents / centsToDollars", () => {
    it("convertit 25 en 2500 centimes", () => {
      assert.equal(dollarsToCents(25), 2500);
    });
    it("convertit 25,50 en 2550 centimes", () => {
      assert.equal(dollarsToCents(25.5), 2550);
    });
    it("convertit 2500 centimes en 25 dollars", () => {
      assert.equal(centsToDollars(2500), 25);
    });
    it("arrondit les centimes", () => {
      assert.equal(dollarsToCents(25.555), 2556);
    });
  });

  describe("formatPrix", () => {
    it("affiche 25,00 USD", () => {
      assert.equal(formatPrix(2500), "25,00 USD");
    });
    it("affiche 25,50 USD", () => {
      assert.equal(formatPrix(2550), "25,50 USD");
    });
    it("retourne null si aucun prix", () => {
      assert.equal(formatPrix(null), null);
    });
  });

  describe("code d'inscription", () => {
    it("génère un code au format F-XXXX-XX", () => {
      const code = genererCodeInscription();
      assert.match(code, /^F-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{2}$/);
    });
    it("valide un code correct", () => {
      assert.equal(estCodeInscriptionValide("F-ABCD-23"), true);
    });
    it("rejette un code invalide", () => {
      assert.equal(estCodeInscriptionValide("F-ABCD-123"), false);
      assert.equal(estCodeInscriptionValide("ABCD-12"), false);
      assert.equal(estCodeInscriptionValide("F-0ABC-12"), false); // 0 interdit
    });
  });

  describe("code d'activation", () => {
    it("valide un code XXXX-XXXX", () => {
      assert.equal(estCodeActivationValide("ABCD-2345"), true);
    });
    it("rejette un code avec 0,1,I,L,O,U", () => {
      assert.equal(estCodeActivationValide("0BCD-1234"), false);
      assert.equal(estCodeActivationValide("ABCD-I234"), false);
    });
  });

  describe("numéro de reçu", () => {
    it("génère R-2026-0042", () => {
      assert.equal(genererNumeroRecu(2026, 42), "R-2026-0042");
    });
    it("génère R-2026-0001", () => {
      assert.equal(genererNumeroRecu(2026, 1), "R-2026-0001");
    });
  });

  describe("hashCodeActivation", () => {
    it("produit un hash déterministe et non le clair", () => {
      const h1 = hashCodeActivation("ABCD-1234");
      const h2 = hashCodeActivation("ABCD-1234");
      assert.equal(h1, h2);
      assert.notEqual(h1, "ABCD-1234");
      assert.equal(h1.length, 64); // sha256 hex
    });
    it("diffère pour un code différent", () => {
      assert.notEqual(hashCodeActivation("ABCD-1234"), hashCodeActivation("ABCD-1235"));
    });
  });

  describe("estExpirée", () => {
    it("retourne true pour une date dans le passé", () => {
      assert.equal(estExpirée(new Date("2020-01-01T00:00:00Z")), true);
    });
    it("retourne false pour une date dans le futur", () => {
      assert.equal(estExpirée(new Date("2099-01-01T00:00:00Z")), false);
    });
    it("accepte une chaîne ISO", () => {
      assert.equal(estExpirée("2020-01-01T00:00:00Z"), true);
    });
  });
});
