import type { Express } from "express";
import { Server } from "http";
import { storage } from "./storage";
import {
  insertExpenseReportSchema, updateExpenseReportSchema,
  insertExpenseItemSchema, updateExpenseItemSchema,
  insertCategorySchema,
} from "@shared/schema";
import { SETTINGS_KEYS } from "@shared/schema";
import { localToday, validateMileageRates } from "@shared/mileage";
import { FIRST_RATE_DATE, isRateDate } from "@shared/currency";
import { fetchDailyRate, isRateFinal } from "./exchange-rates";
import { z } from "zod";

// Strip the X-Powered-By header globally — no need to advertise our stack
function applySecurityHeaders(app: Express) {
  app.disable("x-powered-by");
}

export async function registerRoutes(httpServer: Server, app: Express) {
  applySecurityHeaders(app);

  // ─── Require application/json for all mutating API requests ─────────────────
  // Returns 415 Unsupported Media Type if Content-Type is not application/json.
  // This catches form-urlencoded and other non-JSON bodies before they reach routes.
  app.use("/api", (req, res, next) => {
    if (["POST", "PUT", "PATCH"].includes(req.method)) {
      const ct = req.headers["content-type"] || "";
      if (!ct.startsWith("application/json")) {
        return res.status(415).json({ error: "Content-Type must be application/json" });
      }
    }
    next();
  });

  // ─── Health / identity ──────────────────────────────────────────────────────
  // The Electron main process calls this before pointing the BrowserWindow at
  // the local server. The `app` discriminator lets the shell prove it is
  // talking to *this* application's backend and not another Electron app
  // (e.g. TimeTrack) that happens to be listening on the same port.
  app.get("/api/health", (_req, res) => {
    res.json({
      app: "expense-track",
      appId: "com.expensetrack.app",
      pid: process.pid,
      ok: true,
    });
  });

  // ─── Reports ────────────────────────────────────────────────────────────────
  app.get("/api/reports", (req, res) => {
    res.json(storage.getReports());
  });

  app.get("/api/reports/:id", (req, res) => {
    const id = parseInt(req.params.id);
    const report = storage.getReport(id);
    if (!report) return res.status(404).json({ error: "Report not found" });
    const items = storage.getItemsByReport(id);
    res.json({ report, items });
  });

  app.post("/api/reports", (req, res) => {
    const parsed = insertExpenseReportSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error });
    res.json(storage.createReport(parsed.data));
  });

  app.patch("/api/reports/:id", (req, res) => {
    const id = parseInt(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: "Invalid report id" });

    // Validate + strip unknown keys (incl. `id`) before touching the DB.
    // This is what fixes "mark complete reverts to draft": the old code
    // passed req.body straight into Drizzle's set(), and the spread `id`
    // collided with the auto-increment primary key, aborting the write.
    const parsed = updateExpenseReportSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Invalid report update",
        details: parsed.error.flatten(),
      });
    }
    if (Object.keys(parsed.data).length === 0) {
      return res.status(400).json({ error: "No valid fields to update" });
    }

    // Make sure the report actually exists — prevents a silent no-op
    // update that the client would otherwise interpret as success.
    const existing = storage.getReport(id);
    if (!existing) return res.status(404).json({ error: "Report not found" });

    try {
      const updated = storage.updateReport(id, parsed.data);
      if (!updated) return res.status(500).json({ error: "Update failed" });
      return res.json(updated);
    } catch (err: any) {
      console.error("[PATCH /api/reports/:id] update error:", err);
      return res.status(500).json({ error: err?.message || "Update failed" });
    }
  });

  app.delete("/api/reports/:id", (req, res) => {
    const id = parseInt(req.params.id);
    const report = storage.getReport(id);
    if (!report) return res.status(404).json({ error: "Report not found" });
    storage.deleteReport(id);
    res.json({ ok: true });
  });

  // ─── Items ───────────────────────────────────────────────────────────────────
  app.get("/api/reports/:id/items", (req, res) => {
    res.json(storage.getItemsByReport(parseInt(req.params.id)));
  });

  app.post("/api/reports/:id/items", (req, res) => {
    const reportId = parseInt(req.params.id);
    // Verify the parent report exists before creating an orphaned item
    const report = storage.getReport(reportId);
    if (!report) return res.status(404).json({ error: "Report not found" });
    const parsed = insertExpenseItemSchema.safeParse({ ...req.body, reportId });
    if (!parsed.success) return res.status(400).json({ error: parsed.error });
    res.status(201).json(storage.createItem(parsed.data));
  });

  app.patch("/api/items/:id", (req, res) => {
    const id = parseInt(req.params.id);
    const parsed = updateExpenseItemSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error });
    const updated = storage.updateItem(id, parsed.data);
    if (!updated) return res.status(404).json({ error: "Item not found" });
    res.json(updated);
  });

  app.delete("/api/items/:id", (req, res) => {
    const id = parseInt(req.params.id);
    const item = storage.getItem(id);
    if (!item) return res.status(404).json({ error: "Item not found" });
    storage.deleteItem(id);
    res.json({ ok: true });
  });

  // ─── Categories ───────────────────────────────────────────────────────────────
  app.get("/api/categories/:type", (req, res) => {
    res.json(storage.getCategoriesByType(req.params.type));
  });

  app.post("/api/categories", (req, res) => {
    const parsed = insertCategorySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error });
    res.json(storage.createCategory(parsed.data));
  });

  app.patch("/api/categories/:id", (req, res) => {
    const id = parseInt(req.params.id);
    const updated = storage.updateCategory(id, req.body);
    if (!updated) return res.status(404).json({ error: "Category not found" });
    res.json(updated);
  });

  app.delete("/api/categories/:id", (req, res) => {
    const id = parseInt(req.params.id);
    const cat = storage.getCategory(id);
    if (!cat) return res.status(404).json({ error: "Category not found" });
    storage.deleteCategory(id);
    res.json({ ok: true });
  });

  // ─── Exchange rates ───────────────────────────────────────────────────────────
  // The rate published for a date (today if omitted). Weekends and holidays use
  // the last rate published before them.
  app.get("/api/exchange-rate/:code", async (req, res) => {
    const code = req.params.code.toUpperCase();
    const today = localToday();
    const date = req.query.date ?? today;
    if (!/^[A-Z]{3}$/.test(code)) return res.status(400).json({ error: "Invalid currency code" });
    if (typeof date !== "string" || !isRateDate(date, today)) {
      return res.status(400).json({ error: `Date must be from ${FIRST_RATE_DATE} to today` });
    }
    if (code === "USD") return res.json({ currencyCode: "USD", date, rateDate: date, rateToUsd: 1 });

    const saved = storage.getExchangeRate(code, date);
    if (saved) return res.json(saved);
    try {
      const rate = await fetchDailyRate(code, date);
      if (!rate) return res.status(404).json({ error: `No ${code} rate for ${date}` });
      if (isRateFinal(rate)) storage.saveExchangeRate(rate);
      return res.json(rate);
    } catch {
      return res.status(503).json({ error: "Exchange rate service unavailable" });
    }
  });

  // ─── Bulk save (import/export a whole report) ─────────────────────────────
  app.post("/api/reports/import", (req, res) => {
    const { report, items, filePath } = req.body;
    const newReport = storage.createReport({
      name: report.name || "Imported Report",
      type: report.type,
      submitterName: report.submitterName || "",
      tripPurpose: report.tripPurpose || "",
      dateSubmitted: report.dateSubmitted || "",
      status: report.status || "draft",
      filePath: (typeof filePath === "string" && filePath) ? filePath : (report.filePath || ""),
    });
    const savedItems = [];
    if (Array.isArray(items)) {
      for (const item of items) {
        savedItems.push(storage.createItem({ ...item, id: undefined, reportId: newReport.id }));
      }
    }
    res.json({ report: newReport, items: savedItems });
  });


  // ─── App Settings ────────────────────────────────────────────────────────────
  app.get("/api/settings", (_req, res) => {
    res.json(storage.getSettings());
  });

  app.patch("/api/settings", (req, res) => {
    const patch = req.body as Record<string, string>;
    if (typeof patch !== "object" || patch === null || Array.isArray(patch)) {
      return res.status(400).json({ error: "Body must be a JSON object of key/value strings" });
    }
    for (const [k, v] of Object.entries(patch)) {
      if (typeof v !== "string") {
        return res.status(400).json({ error: `Value for key "${k}" must be a string` });
      }
    }
    // Mileage rates drive reimbursement amounts, so reject anything malformed.
    if (SETTINGS_KEYS.MILEAGE_RATES in patch) {
      const result = validateMileageRates(patch[SETTINGS_KEYS.MILEAGE_RATES]);
      if (!result.ok) return res.status(400).json({ error: result.error });
      patch[SETTINGS_KEYS.MILEAGE_RATES] = JSON.stringify(result.rates);
    }
    res.json(storage.setSettings(patch));
  });

  // ─── Method Not Allowed catch-all for /api/* ────────────────────────────
  // Must be LAST — catches any method not explicitly registered above.
  // Prevents unregistered HTTP methods from falling through to the Vite
  // dev-server catch-all (which would return 200 for everything).
  app.all("/api/*path", (_req, res) => {
    res.status(405).json({ error: "Method not allowed" });
  });
}
