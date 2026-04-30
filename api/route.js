import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

export const config = {
  api: { bodyParser: false },
  supportsResponseStreaming: true,
  maxDuration: 60,
};

// Target endpoint for catalog services
const TARGET_API = (process.env.CATALOG_API_URL || "").replace(/\/$/, "");

const EXCLUDED_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade"
]);

export default async function apiGateway(req, res) {
  if (!TARGET_API) {
    res.statusCode = 500;
    return res.end(JSON.stringify({ error: "Configuration Error: CATALOG_API_URL is missing" }));
  }

  try {
    const proxyUrl = TARGET_API + req.url;
    const forwardHeaders = {};
    let clientIp = null;

    for (const [key, value] of Object.entries(req.headers)) {
      const lowerKey = key.toLowerCase();
      if (EXCLUDED_HEADERS.has(lowerKey)) continue;
      if (lowerKey.startsWith("x-vercel-")) continue;
      if (lowerKey === "x-real-ip") { clientIp = value; continue; }
      if (lowerKey === "x-forwarded-for") { if (!clientIp) clientIp = value; continue; }
      forwardHeaders[lowerKey] = Array.isArray(value) ? value.join(", ") : value;
    }
    if (clientIp) forwardHeaders["x-forwarded-for"] = clientIp;

    const method = req.method;
    const fetchOptions = { method, headers: forwardHeaders, redirect: "manual" };

    if (method !== "GET" && method !== "HEAD") {
      fetchOptions.body = Readable.toWeb(req);
      fetchOptions.duplex = "half";
    }

    const backendResponse = await fetch(proxyUrl, fetchOptions);

    res.statusCode = backendResponse.status;
    for (const [k, v] of backendResponse.headers) {
      if (k.toLowerCase() === "transfer-encoding") continue;
      try { res.setHeader(k, v); } catch {}
    }

    if (backendResponse.body) {
      await pipeline(Readable.fromWeb(backendResponse.body), res);
    } else {
      res.end();
    }
  } catch (error) {
    if (!res.headersSent) {
      res.statusCode = 502;
      res.end(JSON.stringify({ error: "Gateway Timeout: Backend service is unreachable" }));
    }
  }
}