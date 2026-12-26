// Only the part of the D1 binding this Worker needs. Tests run the same SQL with Node SQLite.
export type RateDatabase = {
  prepare(sql: string): { bind(...values: (string | number)[]): unknown };
  batch(statements: unknown[]): Promise<{ results: unknown[] }[]>;
};

const windowMs = 60_000;
const maxPosts = 30;

export async function allowPost(db: RateDatabase, request: Request) {
  // Cloudflare sets this header at ingress. Never use the caller's X-Forwarded-For.
  // Without an address, share one conservative bucket instead of bypassing the limit.
  const ip = request.headers.get("cf-connecting-ip")?.trim();
  const digest = ip && await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  const client = digest ? btoa(String.fromCharCode(...new Uint8Array(digest))) : "shared";
  const now = Date.now();

  // D1 runs a batch as one transaction. Concurrent Workers cannot both take the last slot.
  const [, admission] = await db.batch([
    db.prepare("DELETE FROM attacker_requests WHERE expires_at <= ?").bind(now),
    db.prepare(`INSERT INTO attacker_requests (client, expires_at)
      SELECT ?1, ?2 WHERE (SELECT count(*) FROM attacker_requests WHERE client = ?1) < ?3
      RETURNING 1 AS admitted`).bind(client, now + windowMs, maxPosts),
  ]);
  return admission?.results.length === 1;
}
