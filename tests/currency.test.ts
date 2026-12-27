import test from "node:test";
import assert from "node:assert/strict";
import { convert, isRateDate, isRateMissing, isRatePending, rateDay, rateForAmountEdit } from "../shared/currency";

const eur = { currency: "EUR", amount: 100, amountUsd: 120, exchangeRate: 1.2 };

test("a saved item keeps its own rate, whatever the looked-up rate is", () => {
  assert.equal(rateForAmountEdit(eur, undefined), 1.2);
  assert.equal(rateForAmountEdit(eur, 1.5), 1.2);
});
test("a missing rate uses the looked-up rate, or stays unknown", () => {
  const bad = { ...eur, amountUsd: 100, exchangeRate: 1 };
  assert.equal(rateForAmountEdit(bad, 1.5), 1.5);
  assert.equal(rateForAmountEdit(bad, undefined), undefined);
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
  assert.equal(rateForAmountEdit({ currency: "USD", exchangeRate: 1 }, undefined), 1);
  assert.equal(isRateMissing({ currency: "USD", exchangeRate: 1 }), false);
  assert.equal(isRateMissing({ currency: "EUR", isMileage: true, exchangeRate: 1 }), false);
});
test("the expense date chooses the rate", () => {
  assert.equal(rateDay("2026-06-20", "2026-07-01", "2026-12-27"), "2026-06-20");
  assert.equal(rateDay("", "2026-07-01", "2026-12-27"), "2026-07-01", "undated uses the submitted date");
  assert.equal(rateDay("", "", "2026-12-27"), "2026-12-27", "undated drafts use today");
  assert.equal(rateDay("2027-02-01", "", "2026-12-27"), "2026-12-27", "future dates use today");
});
test("only real dates with published rates are looked up", () => {
  for (const d of ["0002-06-01", "1998-12-31", "2026-02-30", "2026-12-28", "", "x"]) assert.equal(isRateDate(d, "2026-12-27"), false, d);
  for (const d of ["1999-01-04", "2026-12-27"]) assert.equal(isRateDate(d, "2026-12-27"), true, d);
});
