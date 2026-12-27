import assert from "node:assert/strict";
import test from "node:test";
import {
  formatRate, localToday, mileageAmount, mileageDate, rateForDate, rateUsed,
  readMileageRates, validateMileageRates,
} from "../shared/mileage";

const rates = readMileageRates(undefined);

test("2026 rates change on July 1 and the latest carries forward", () => {
  assert.deepEqual(["2026-01-01", "2026-06-30", "2026-07-01", "2026-12-31", "2027-03-01"]
    .map(d => rateForDate(rates, d)), [0.725, 0.725, 0.76, 0.76, 0.76]);
  assert.equal(rateForDate(rates, "2025-12-31"), 0.725);
});

test("prepaid and undated mileage use the submitted date, then today", () => {
  assert.equal(mileageDate("2026-05-01", "2026-08-01", "2027-01-02"), "2026-05-01");
  assert.equal(mileageDate("prepaid", "2026-06-01", "2027-01-02"), "2026-06-01");
  assert.equal(mileageDate("prepaid", "", "2027-01-02"), "2027-01-02");
  assert.equal(mileageDate("", undefined, "2027-01-02"), "2027-01-02");
});

test("today is the local calendar date, including late evening", () => {
  assert.equal(localToday(new Date(2026, 11, 31, 23, 30)), "2026-12-31");
});

test("amounts round half-cents up", () => {
  assert.equal(mileageAmount(7, 0.725), 5.08);
  assert.equal(mileageAmount(1, 0.725), 0.73);
  assert.equal(mileageAmount(100, 0.76), 76);
  assert.equal(mileageAmount(0, 0.76), 0);
});

test("saved amounts report the rate they were calculated with", () => {
  assert.equal(rateUsed(100, 72.5, 0.76, rates), 0.725);
  assert.equal(rateUsed(7, 5.075, 0.725, rates), 0.725);
  assert.equal(rateUsed(100, 76, 0.76, rates), 0.76);
  assert.equal(rateUsed(100, 67, 0.76, rates), 0.67);
  assert.equal(rateUsed(100, 72.5, 0.8, [{ effectiveFrom: "2027-01-01", rate: 0.8 }]), 0.725);
});

test("stored rates are validated and sorted; damaged settings use the defaults", () => {
  const result = validateMileageRates('[{"effectiveFrom":"2026-07-01","rate":0.76},{"effectiveFrom":"2026-01-01","rate":0.725}]');
  assert.ok(result.ok && result.rates[0].rate === 0.725);
  for (const bad of ["", "x", "[]", '[{"effectiveFrom":"2026-13-01","rate":0.7}]', '[{"effectiveFrom":"2026-01-01","rate":72.5}]']) {
    assert.equal(validateMileageRates(bad).ok, false, bad);
  }
  assert.deepEqual(readMileageRates("broken"), rates);
});

test("rates display with two to four decimals", () => {
  assert.deepEqual([0.725, 0.76, 0.7, 1, 0.7255].map(formatRate), ["$0.725", "$0.76", "$0.70", "$1.00", "$0.7255"]);
});
