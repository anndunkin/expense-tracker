import type { Request, Response, NextFunction } from "express";

const LOOPBACK_NAMES = ["127.0.0.1", "localhost", "[::1]"];

/**
 * Only this app's own window may use the local server.
 *
 * Listening on 127.0.0.1 keeps other computers out, but any website open in a
 * browser on this computer can still send requests here. Three checks stop that:
 *   - Host must be this server's own address (blocks DNS rebinding).
 *   - Origin, when a browser sends one, must be this server.
 *   - Sec-Fetch-Site, when a browser sends one, must not name another site.
 * Requests without browser headers (the Electron main process, tests) pass.
 */
export function localRequestsOnly(req: Request, res: Response, next: NextFunction) {
  const port = req.socket.localPort;
  const allowedHosts = LOOPBACK_NAMES.map((name) => `${name}:${port}`);
  const host = (req.headers.host ?? "").toLowerCase();
  if (!allowedHosts.includes(host)) {
    return res.status(403).json({ error: "Forbidden" });
  }

  if (req.path === "/api" || req.path.toLowerCase().startsWith("/api/")) {
    const origin = req.headers.origin;
    if (origin !== undefined && origin.toLowerCase() !== `http://${host}`) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const site = req.headers["sec-fetch-site"];
    if (site !== undefined && site !== "same-origin" && site !== "none") {
      return res.status(403).json({ error: "Forbidden" });
    }
  }
  next();
}
