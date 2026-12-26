import { allowPost, type RateDatabase } from "./rateLimit";
import { GET, POST } from "./route";
import { isLive, type Runtime } from "./llm";

declare const SITE_FILES: Record<string, [string, string]>;

export default {
  async fetch(req: Request, env: Runtime & { DB: RateDatabase }) {
    const url = new URL(req.url);
    if (url.pathname === "/api/attacker") {
      if (req.method === "GET") return GET(env);
      if (req.method !== "POST") return new Response(null, {status: 405});
      // Charge all POSTs before inspecting the content type, size, JSON or command history.
      try {
        if (!await allowPost(env.DB, req)) {
          return Response.json({ error: "Too many requests" }, { status: 429 });
        }
      } catch {
        // Never send an unmetered request to the model if storage is unavailable.
        return Response.json({ error: "Service unavailable" }, { status: 503 });
      }
      if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
        return new Response(null, {status: 415});
      if (Number(req.headers.get("content-length")) > 65536)
        return new Response(null, {status: 413});
      return POST(req, env);
    }
    if (req.method !== "GET" && req.method !== "HEAD")
      return new Response(null, {status: 405});
    const path = url.pathname === "/" ? "/index.html" : url.pathname;
    if (path === "/index.html" && isLive(env) && url.searchParams.get("opponent") !== "haiku") {
      url.searchParams.set("opponent", "haiku");
      return new Response(null, {status: 302, headers: {Location: url.pathname + url.search, "Cache-Control": "no-store"}});
    }
    const hit = SITE_FILES[path];
    if (!hit) return new Response("Not found", {status:404});
    const [type, encoded] = hit;
    const headers = {
      "Content-Type": type,
      "X-Content-Type-Options":"nosniff",
      "Cache-Control": path.startsWith("/assets/") ? "private, max-age=31536000, immutable" : "private, no-cache"
    };
    if (req.method === "HEAD") return new Response(null,{headers});
    const decoded = atob(encoded);
    const bytes = new Uint8Array(decoded.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = decoded.charCodeAt(i);
    return new Response(bytes, {headers});
  }
};
