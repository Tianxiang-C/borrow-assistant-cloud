#!/usr/bin/env bash
# This test must never use account credentials or existing databases.
set -euo pipefail
source_dir="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
pid=""
cleanup(){
  if [ -n "$pid" ]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi
  rm -rf -- "$tmp"
}
trap cleanup EXIT
mkdir -p "$tmp/home" "$tmp/cloud"
cp -R "$source_dir/." "$tmp/cloud/"
cd "$tmp/cloud"
rm -f wrangler.production.jsonc wrangler.local.jsonc .dev.vars .dev.vars.* .env .env.*
clean(){ env -i PATH="$PATH" HOME="$tmp/home" CI=true WRANGLER_SEND_METRICS=false "$@"; }
wr(){ clean npx --yes wrangler@4.167.0 "$@"; }
clean env BORROW_WORKER_NAME=borrow-local-check BORROW_D1_NAME=borrow-local-check BORROW_D1_ID=11111111-2222-4333-8444-555555555555 node render-config.mjs
# The production-shaped config is checked by the real bundler, but never uploaded.
wr deploy --dry-run --config wrangler.production.jsonc --outdir "$tmp/bundle"
# Local-only config adds simulated credentials, removes scheduled triggers.
clean node --input-type=module -e '
import {readFileSync,writeFileSync} from "node:fs";
const c=JSON.parse(readFileSync("wrangler.production.jsonc","utf8"));
delete c.triggers;
c.vars={ADMIN_TOKEN:"T".repeat(64),GITHUB_SESSION_SECRET:"a".repeat(64),AI_ENCRYPTION_SECRET:"b".repeat(64),ENABLE_SECURITY_RATE_LIMITS:"1"};
writeFileSync("wrangler.local.jsonc",JSON.stringify(c),{mode:0o600});'
db(){ wr d1 execute DB --local --config wrangler.local.jsonc --persist-to "$tmp/state" "$@"; }
db --file schema.sql
for sql in migrations/0002_email.sql migrations/0003_official_renewal_counts.sql migrations/0004_manual_renewal_date.sql; do db --file "$sql"; done
db --command "INSERT INTO loans(loan_key,title,author,barcode,loan_date,due_date,first_due_date,status,source,confirmed_at,updated_at,renew_remaining) VALUES('fixture-old','Existing fictional book','Fictional author','00123','2025-01-01','2025-03-02','2025-03-02','active','manual','2025-01-01T00:00:00Z','2025-01-01T00:00:00Z',1); INSERT INTO settings(key,value) VALUES('enabled','0');"
# Run the actual Worker against local D1. No live OAuth, AI or notifications.
wr dev --local --ip 127.0.0.1 --port 8791 --config wrangler.local.jsonc --persist-to "$tmp/state" >"$tmp/worker.log" 2>&1 &
pid=$!
ready=0
for i in $(seq 1 60); do
  if curl -fsS --max-time 2 http://127.0.0.1:8791/health >/dev/null 2>&1; then ready=1; break; fi
  if ! kill -0 "$pid" 2>/dev/null; then break; fi
  sleep 1
done
if [ "$ready" != 1 ]; then echo 'Local Worker failed to start'; tail -40 "$tmp/worker.log"; exit 1; fi
clean node integration/worker-smoke.mjs
echo 'Worker and D1 integration: PASS'
