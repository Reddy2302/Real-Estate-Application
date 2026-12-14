import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  formatConstructionStatus,
  formatFurnishing,
  formatInrPrice,
  formatPricePerSqft,
  formatPropertyPrice,
} from "../src/lib/format.ts";

describe("Frontend Formatting & Domain Utilities", () => {
  test("formatInrPrice formats Lakhs and Crores accurately", () => {
    assert.equal(formatInrPrice(25000000), "₹2.50 Cr");
    assert.equal(formatInrPrice(7500000), "₹75 Lakh");
    assert.equal(formatInrPrice(85000), "₹85,000");
    assert.equal(formatInrPrice(null), "Price on Request");
  });

  test("formatPropertyPrice distinguishes SALE and RENT listings", () => {
    assert.equal(formatPropertyPrice({ transactionType: "SALE", price: 15000000 }), "₹1.50 Cr");
    assert.equal(
      formatPropertyPrice({ transactionType: "RENT", price: 65000, monthlyRent: 65000 }),
      "₹65,000 / mo",
    );
  });

  test("formatPricePerSqft computes per sq.ft rate safely", () => {
    assert.equal(formatPricePerSqft(20000000, 2000), "₹10,000 / sq.ft");
    assert.equal(formatPricePerSqft(20000000, 0), null);
  });

  test("formatConstructionStatus and formatFurnishing return readable labels", () => {
    assert.equal(formatConstructionStatus("READY_TO_MOVE"), "Ready to Move");
    assert.equal(formatConstructionStatus("UNDER_CONSTRUCTION"), "Under Construction");
    assert.equal(formatFurnishing("SEMIFURNISHED"), "Semi-Furnished");
    assert.equal(formatFurnishing("FURNISHED"), "Fully Furnished");
  });
});
