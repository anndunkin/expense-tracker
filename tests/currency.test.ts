import test from "node:test";
import assert from "node:assert/strict";
import { convert, isRateMissing, isRatePending, rateForAmountEdit } from "../shared/currency";

const eur = { currency: "EUR", amount: 100, amountUsd: 120, exchangeRate: 1.2 };

test("a saved item keeps its own rate, whatever the latest rate is", () => {
  assert.equal(rateForAmountEdit(eur, {}), 1.2);
  assert.equal(rateForAmountEdit(eur, { EUR: 1.5 }), 1.2);
});
test("a missing rate uses the latest rate, or stays unknown", () => {
  const bad = { ...eur, amountUsd: 100, exchangeRate: 1 };
  assert.equal(rateForAmountEdit(bad, { EUR: 1.5 }), 1.5);
  assert.equal(rateForAmountEdit(bad, {}), undefined);
});
test("an unknown rate never converts one to one", () => {
  assert.deepEqual(convert(100, undefined), { exchangeRate: 1, amountUsd: 0 });
  assert.deepEqual(convert(100, 1.2345), { exchangeRate: 1.2345, amountUsd: 123.45 });
});
test("only unconverted items are filled in automatically", () => {
  assert.equal(isRatePending({ ...eur, exchangeRate: 1, amountUsd: 0 }), true);
  assert.equal(isRatePending({ ...eur, exchangeRate: 1, amountUsd: 100 }), false);
  assert.equal(isRateMissing({ ...eur, exchangeRate: 1, amountUsd: 100 }), true);
});
test("USD and mileage always use 1", () => {
  assert.equal(rateForAmountEdit({ currency: "USD", exchangeRate: 1 }, {}), 1);
  assert.equal(isRateMissing({ currency: "USD", exchangeRate: 1 }), false);
  assert.equal(isRateMissing({ currency: "EUR", isMileage: true, exchangeRate: 1 }), false);
});
