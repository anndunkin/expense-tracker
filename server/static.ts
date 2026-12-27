import express from 'express';
import type { Express } from 'express';
import fs from "node:fs";
import path from "node:path";

export function serveStatic(app: Express) {
  // In production (Electron), STATIC_DIR is set by main.cjs to process.resourcesPath/public.
  // In dev, fall back to __dirname-relative path.
  const distPath = process.env.STATIC_DIR || path.resolve(__dirname, "..", "dist", "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  // Read once at startup rather than on every request.
  const indexHtml = fs.readFileSync(path.join(distPath, "index.html"), "utf-8");

  app.use(express.static(distPath));

  // fall through to index.html if the file doesn't exist
  app.use("/{*path}", (_req, res) => {
    res.type("html").send(indexHtml);
  });
}
