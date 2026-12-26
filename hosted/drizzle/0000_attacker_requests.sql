CREATE TABLE attacker_requests (
  client TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX attacker_client ON attacker_requests (client);
--> statement-breakpoint
CREATE INDEX attacker_expiry ON attacker_requests (expires_at);
