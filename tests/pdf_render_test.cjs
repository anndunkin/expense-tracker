// Runs inside Electron against the built app (npm run build first):
//   npx electron tests/pdf_render_test.cjs
// Drives the real UI: edits mileage and rates, saves a report, opens the print
// view while the "Report saved" message is showing, and prints a multi-page PDF.
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { allocateFreePort, waitForOwnServer } = require("../electron/port-utils.cjs");

const root = path.join(__dirname, "..");
const outDir = process.env.PDF_TEST_OUT || fs.mkdtempSync(path.join(os.tmpdir(), "expense-pdf-"));
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "expense-data-"));
app.setPath("userData", path.join(dataDir, "profile"));
app.commandLine.appendSwitch("disable-gpu");

const log = console.log;
console.log = (...args) => { if (!String(args[0]).includes("[express]")) log(...args); };

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const port = await allocateFreePort();
  Object.assign(process.env, {
    DATA_DIR: dataDir, PORT: String(port), HOST: "127.0.0.1", NODE_ENV: "production",
    STATIC_DIR: path.join(root, "dist", "public"),
    BETTER_SQLITE3_BINDING: process.env.TEST_SQLITE_BINDING
      || path.join(root, `node_modules/better-sqlite3/prebuilds/${process.platform}-${process.arch}.node`),
  });
  require(path.join(root, "dist", "index.cjs"));
  await waitForOwnServer(port);
  // Exchange rates come from a stub, so the test controls the rate and outages.
  let rates = null; // "CODE|date" → USD per unit; ECB does not quote AED
  const requests = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, ...rest) => {
    if (!String(url).startsWith("https://api.frankfurter.dev/v2/")) return realFetch(url, ...rest);
    if (!rates) throw new Error("offline");
    const [, ecb, code, date] = String(url).match(/^https:\/\/api\.frankfurter\.dev\/v2(\/providers\/ecb)?\/rate\/([A-Z]{3})\/USD\?date=(.+)$/);
    requests.push(`${code}|${date}`);
    const rate = rates[`${code}|${date}`];
    if ((ecb && code === "AED") || !rate) return new Response("{}", { status: ecb && code === "AED" ? 422 : 404 });
    return Response.json({ date, base: code, quote: "USD", rate });
  };
  const base = `http://127.0.0.1:${port}`;
  const api = async (method, url, body) => {
    const res = await fetch(base + url, {
      method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };

  const win = new BrowserWindow({ show: true, width: 1280, height: 860 });
  const js = code => win.webContents.executeJavaScript(code, true);
  const waitFor = async (code, label) => {
    for (let i = 0; i < 100; i++) {
      if (await js(`!!(${code})`)) return;
      await new Promise(r => setTimeout(r, 100));
    }
    throw new Error(`Timed out waiting for ${label || code}`);
  };
  const el = id => `document.querySelector('[data-testid="${id}"]')`;
  const click = async id => { await waitFor(el(id)); await js(`${el(id)}.click()`); };
  const type = async (id, value) => {
    await waitFor(el(id));
    await js(`{ const e = ${el(id)};
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, ${JSON.stringify(value)});
      e.dispatchEvent(new Event('input', { bubbles: true })); }`);
    await new Promise(r => setTimeout(r, 100));
  };
  const go = async hash => { await js(`location.hash = ${JSON.stringify(hash)}`); await new Promise(r => setTimeout(r, 300)); };

  // ── Rate validation ────────────────────────────────────────────────────────
  const badRates = [
    "not json", "[]", "{}", '[{"effectiveFrom":"2026-02-30","rate":0.7}]',
    '[{"effectiveFrom":"2026-01-01","rate":0}]', '[{"effectiveFrom":"2026-01-01","rate":-1}]',
    '[{"effectiveFrom":"2026-01-01","rate":76}]', '[{"effectiveFrom":"2026-01-01","rate":"0.7"}]',
    '[{"effectiveFrom":"2026-01-01","rate":0.7},{"effectiveFrom":"2026-01-01","rate":0.8}]',
  ];
  for (const mileageRates of badRates) {
    assert.equal((await api("PATCH", "/api/settings", { mileageRates })).status, 400, mileageRates);
  }

  // ── Fixture: 60 rows, long text, both sections, one legacy mileage amount ──
  const { body: report } = await api("POST", "/api/reports", {
    name: "PDF layout test", type: "travel", submitterName: "Test User", tripPurpose: "Layout", status: "draft",
  });
  const add = item => api("POST", `/api/reports/${report.id}/items`, {
    date: "2026-11-02", purpose: "", category: "Supplies", amount: 10, amountUsd: 10,
    currency: "USD", exchangeRate: 1, ...item,
  });
  const mileage = { category: "Mileage Reimbursement", isMileage: true, purpose: "Drive" };
  const { body: legacy } = await add({ ...mileage, date: "2026-08-10", miles: 100, amount: 72.5, amountUsd: 72.5 });
  const { body: june } = await add({ ...mileage, date: "2026-06-30", miles: 7, amount: 5.075, amountUsd: 5.075 });
  for (let i = 1; i <= 58; i++) {
    await add({ purpose: `Row-${String(i).padStart(2, "0")}${i % 7 ? "" : " with a long description that wraps onto another line".repeat(3)}`, billedToCard: i > 45 });
  }

  const newCategory = async name => (await api("POST", "/api/categories", { reportType: "travel", name, sortOrder: 99, isDefault: false })).body.id;
  const hasCategory = async id => (await api("GET", "/api/categories/travel")).body.some(c => c.id === id);
  const cat1 = await newCategory("Delete me in the editor");
  const cat2 = await newCategory("Delete me in Settings");
  await win.loadURL(`${base}/#/report/${report.id}`);
  await waitFor(el("input-amount-0"));
  const usd = async id => (await api("GET", `/api/reports/${report.id}`)).body.items.find(i => i.id === id).amountUsd;

  // ── Saving without edits leaves stored amounts alone, even at an old rate ──
  await click("button-file-save");
  await waitFor(`document.body.innerText.includes("Report saved")`, "saved message");
  assert.equal(await usd(legacy.id), 72.5);
  assert.equal(await usd(june.id), 5.075);
  assert.ok(await js(`!!${el("button-update-mileage-0")}`), "old-rate mileage is flagged");
  assert.ok(await js(`!${el("button-update-mileage-1")}`), "June mileage is not flagged");

  // ── Print while the message is still on screen ─────────────────────────────
  await click("button-print");
  await waitFor(`document.querySelector(".print-page")`);
  assert.ok(await js(`document.body.innerText.includes("Report saved")`), "message must be showing for this test");
  fs.writeFileSync(path.join(outDir, "report.pdf"),
    await win.webContents.printToPDF({ pageSize: "Letter", printBackground: true, preferCSSPageSize: true }));
  await js(`document.documentElement.classList.add("dark")`);
  fs.writeFileSync(path.join(outDir, "report-dark.pdf"),
    await win.webContents.printToPDF({ pageSize: "Letter", printBackground: true }));
  await js(`document.documentElement.classList.remove("dark")`);
  win.webContents.debugger.attach();
  await win.webContents.debugger.sendCommand("Emulation.setEmulatedMedia", { media: "print" });
  const overlays = await js(`[...document.querySelectorAll("body *")].filter(e =>
    ["fixed", "sticky"].includes(getComputedStyle(e).position) && e.offsetWidth > 1).map(e => e.outerHTML.slice(0, 120))`);
  await win.webContents.debugger.sendCommand("Emulation.setEmulatedMedia", { media: "" });
  assert.deepEqual(overlays, [], "nothing may float over the printed report");
  const printed = await js(`document.querySelector(".print-page").innerText`);
  assert.match(printed, /100 miles × \$0\.725/);
  assert.match(printed, /7 miles × \$0\.725/);
  for (let i = 1; i <= 58; i++) assert.ok(printed.includes(`Row-${String(i).padStart(2, "0")}`));

  // ── Dates choose the rate when mileage is edited ───────────────────────────
  await go(`#/report/${report.id}`);
  await click("button-update-mileage-0");
  await type("input-amount-1", "10");
  await click("button-file-save");
  await new Promise(r => setTimeout(r, 2500));
  assert.equal(await usd(legacy.id), 76);
  assert.equal(await usd(june.id), 7.25);
  await type("input-date-1", "2026-07-01");
  await click("button-file-save");
  await new Promise(r => setTimeout(r, 2500));
  assert.equal(await usd(june.id), 7.6);

  // ── Edit rates in Settings; saved mileage must not move ────────────────────
  await go("#/settings");
  await click("button-add-rate");
  await type("input-rate-date-2", "2027-01-01");
  await type("input-rate-2", "0.8");
  fs.writeFileSync(path.join(outDir, "settings.png"), (await win.webContents.capturePage()).toPNG());
  await click("button-save-rates");
  await waitFor(`document.body.innerText.includes("Mileage rates saved")`);
  let saved = JSON.parse((await api("GET", "/api/settings")).body.mileageRates);
  assert.deepEqual(saved.map(r => r.rate), [0.725, 0.76, 0.8]);
  assert.equal(await usd(legacy.id), 76);
  await click("button-delete-rate-2");
  await waitFor(el("button-confirm-delete-rate"));
  win.setContentSize(500, 300);
  await new Promise(r => setTimeout(r, 400));
  fs.writeFileSync(path.join(outDir, "delete-dialog.png"), (await win.webContents.capturePage()).toPNG());
  win.setContentSize(1280, 860);
  await click("button-confirm-delete-rate");
  await click("button-save-rates");
  await new Promise(r => setTimeout(r, 500));
  saved = JSON.parse((await api("GET", "/api/settings")).body.mileageRates);
  assert.equal(saved.length, 2);

  // ── Foreign currency ──────────────────────────────────────────────────────
  const { body: trip } = await api("POST", "/api/reports", { name: "Currency test", type: "travel", submitterName: "Test User", status: "draft" });
  const addTo = async item => (await api("POST", `/api/reports/${trip.id}/items`, {
    date: "2026-06-01", purpose: "Hotel", category: "Supplies", exchangeRate: 1, ...item })).body;
  const eur1 = await addTo({ currency: "EUR", amount: 100, amountUsd: 120, exchangeRate: 1.2 });
  const eur2 = await addTo({ currency: "EUR", amount: 50, amountUsd: 60, exchangeRate: 1.2 });
  const waiting = await addTo({ currency: "GBP", amount: 10, amountUsd: 0 });
  const oldBug = await addTo({ currency: "EUR", amount: 30, amountUsd: 30 });
  const item = async id => { const i = (await api("GET", `/api/reports/${trip.id}`)).body.items.find(x => x.id === id); return i && [i.amountUsd, i.exchangeRate]; };
  const save = async () => { await click("button-file-save"); await new Promise(r => setTimeout(r, 1200)); };
  await go(`#/report/${trip.id}`);
  await type("input-amount-0", "110");
  await save();
  assert.deepEqual(await item(eur1.id), [132, 1.2], "editing an amount keeps the item's saved rate");
  assert.deepEqual(await item(waiting.id), [0, 1], "no rate available: USD is not guessed");
  assert.deepEqual(await item(oldBug.id), [30, 1], "a suspect saved amount is flagged, not changed");
  fs.writeFileSync(path.join(outDir, "rate-needed.png"), (await win.webContents.capturePage()).toPNG());
  const today = (d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`)(new Date());
  rates = {
    "EUR|2026-06-01": 2, "GBP|2026-06-01": 1.25, "EUR|2026-06-20": 1.5,
    [`EUR|${today}`]: 1.1, [`AED|${today}`]: 0.25,
  };
  await click("button-get-rate-3");
  await waitFor(`!${el("button-get-rate-3")}`, "EUR rate");
  await click("button-get-rate-2");
  await waitFor(`!${el("button-get-rate-2")}`, "GBP rate");
  await save();
  assert.deepEqual(await item(oldBug.id), [60, 2]);
  assert.deepEqual(await item(waiting.id), [12.5, 1.25]);
  assert.deepEqual(await item(eur1.id), [132, 1.2], "loading a new rate leaves saved items alone");
  assert.deepEqual(await item(eur2.id), [60, 1.2], "loading a new rate leaves saved items alone");

  // ── The expense date chooses the rate ─────────────────────────────────────
  await type("input-date-0", "2026-06-20");
  await new Promise(r => setTimeout(r, 500));
  await save();
  assert.deepEqual(await item(eur1.id), [165, 1.5], "a date edit uses that day's rate");
  assert.deepEqual(await item(eur2.id), [60, 1.2], "other items are untouched");
  await type("input-date-0", "0002-06-21");
  await type("input-date-0", "2026-06-21");
  await waitFor(el("button-get-rate-0"), "link when the day has no rate");
  await save();
  assert.deepEqual(await item(eur1.id), [0, 1], "another day's rate is never substituted");
  assert.ok(!requests.some(r => r.includes("|0")), "partly typed years are not looked up");
  await type("input-date-0", "");
  await new Promise(r => setTimeout(r, 500));
  await save();
  assert.deepEqual(await item(eur1.id), [121, 1.1], "undated drafts use today's rate");
  await type("input-date-0", "2026-06-20");
  await new Promise(r => setTimeout(r, 500));
  await click("checkbox-prepaid-0");
  await new Promise(r => setTimeout(r, 500));
  await save();
  assert.deepEqual(await item(eur1.id), [121, 1.1], "prepaid items on drafts use today's rate");

  const before = requests.length;
  await click("button-add-item");
  await type("input-amount-4", "40");
  await waitFor(el("select-currency-4"));
  await js(`${el("select-currency-4")}.focus(); ${el("select-currency-4")}.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))`);
  await waitFor(`[...document.querySelectorAll('[role=option]')].some(o => o.textContent.includes("AED"))`, "currency menu");
  await js(`{ const o = [...document.querySelectorAll('[role=option]')].find(o => o.textContent.includes("AED")); o.focus(); o.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); }`);
  await new Promise(r => setTimeout(r, 500));
  await save();
  const aed = (await api("GET", `/api/reports/${trip.id}`)).body.items.find(i => i.currency === "AED");
  assert.deepEqual([aed.date, aed.amountUsd, aed.exchangeRate], [today, 10, 0.25], "a new item converts at its date's rate");
  assert.ok(requests.length > before);
  const lookups = requests.length;
  assert.equal((await api("GET", "/api/exchange-rate/EUR?date=2026-06-20")).body.rateToUsd, 1.5);
  assert.equal(requests.length, lookups, "published rates are stored");
  fs.writeFileSync(path.join(outDir, "rates-by-date.png"), (await win.webContents.capturePage()).toPNG());

  // ── Deleting asks first ───────────────────────────────────────────────────
  const cancelThenConfirm = async (button, exists) => {
    await click(button);
    await waitFor(el("button-confirm-delete"));
    await click("button-cancel-delete");
    await waitFor(`!${el("button-confirm-delete")}`);
    assert.ok(await exists(), "cancel keeps the entry");
    await click(button);
    await waitFor(el("button-confirm-delete"));
    win.setContentSize(500, 300);
    await new Promise(r => setTimeout(r, 400));
    const box = await js(`(() => { const r = ${el("button-confirm-delete")}.getBoundingClientRect(); return [r.top >= 0, r.bottom <= innerHeight]; })()`);
    assert.deepEqual(box, [true, true], "delete button is visible in a small window");
    fs.writeFileSync(path.join(outDir, `confirm-${button}.png`), (await win.webContents.capturePage()).toPNG());
    win.setContentSize(1280, 860);
    await click("button-confirm-delete");
    await new Promise(r => setTimeout(r, 600));
    assert.ok(!(await exists()), "confirm deletes the entry");
  };
  await cancelThenConfirm("button-remove-item-1", async () => !!(await item(eur2.id)));
  await click("button-manage-categories");
  await cancelThenConfirm(`button-delete-category-${cat1}`, () => hasCategory(cat1));
  await go("#/settings");
  await waitFor(`[...document.querySelectorAll('[role=tab]')].length`);
  await js(`[...document.querySelectorAll('[role=tab]')].find(t => t.textContent.includes("Travel")).dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }))`);
  await cancelThenConfirm(`button-delete-category-${cat2}`, () => hasCategory(cat2));

  await go(`#/report/${report.id}`);
  await waitFor(el("input-amount-0"));
  await new Promise(r => setTimeout(r, 800));
  fs.writeFileSync(path.join(outDir, "editor.png"), (await win.webContents.capturePage()).toPNG());
  console.log(`PASS: PDF rendering, mileage rates, currency and delete confirmations (${outDir})`);
}

app.whenReady().then(main).then(() => app.exit(0), error => { console.error(error); app.exit(1); });
