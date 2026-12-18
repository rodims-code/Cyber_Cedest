import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  emailDepuisTelephone,
  telephoneDepuisEmail,
} from "@/lib/email-par-telephone";

describe("emailDepuisTelephone", () => {
  it("convertit 243812345678 en e-mail technique", () => {
    assert.equal(emailDepuisTelephone("243812345678"), "243812345678@eleve.cybercedest.invalid");
  });
  it("accepte un numéro normalisé 243XXXXXXXXX", () => {
    assert.equal(emailDepuisTelephone("243812345678"), "243812345678@eleve.cybercedest.invalid");
  });
  it("retourne null pour un numéro invalide", () => {
    assert.equal(emailDepuisTelephone("081234567"), null);
    assert.equal(emailDepuisTelephone("n'importe quoi"), null);
    assert.equal(emailDepuisTelephone("2438123456789"), null);
  });
  it("telephoneDepuisEmail est l'inverse", () => {
    const email = emailDepuisTelephone("243812345678");
    assert.equal(telephoneDepuisEmail(email!), "243812345678");
  });
  it("telephoneDepuisEmail retourne null pour un autre email", () => {
    assert.equal(telephoneDepuisEmail("gerant@cybercedest.cd"), null);
  });
});
