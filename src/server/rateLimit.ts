/**
 * Small per-IP limit held in memory. On serverless hosts each instance has its own
 * counter, so also set a spend limit on the API key before the site goes public.
 */
const hits = new Map<string, { count: number; resetAt: number }>();

export function allowRequest(request: Request, limit = 30, windowMs = 60_000, now = Date.now()) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (hits.size > 5_000) hits.clear();
  const entry = hits.get(ip);
  if (!entry || entry.resetAt <= now) {
    hits.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}
