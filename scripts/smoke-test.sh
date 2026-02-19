#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# smoke-test.sh
# Post-deployment smoke tests. Set SMOKE_URL env var before running.
# Usage: SMOKE_URL=https://your-app.com bash scripts/smoke-test.sh
# ─────────────────────────────────────────────────────────────────────────────

set -euo pipefail

BASE_URL="${SMOKE_URL:-http://localhost:3000}"
TIMEOUT=10
MAX_RETRIES=5
RETRY_DELAY=10

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

PASS=0
FAIL=0

log_pass() { echo -e "${GREEN}✔ PASS${NC} — $1"; ((PASS++)); }
log_fail() { echo -e "${RED}✘ FAIL${NC} — $1"; ((FAIL++)); }
log_info() { echo -e "${YELLOW}ℹ${NC} $1"; }

# Wait for app to be reachable
wait_for_app() {
  log_info "Waiting for app at $BASE_URL ..."
  local attempt=0
  until curl -sf --max-time "$TIMEOUT" "$BASE_URL/health/live" > /dev/null 2>&1; do
    ((attempt++))
    if [ "$attempt" -ge "$MAX_RETRIES" ]; then
      log_fail "App did not become reachable after $MAX_RETRIES attempts"
      exit 1
    fi
    log_info "Attempt $attempt/$MAX_RETRIES — retrying in ${RETRY_DELAY}s..."
    sleep "$RETRY_DELAY"
  done
  log_info "App is reachable."
}

# Generic HTTP assertion
assert_status() {
  local description="$1"
  local url="$2"
  local expected_status="$3"
  local method="${4:-GET}"
  local body="${5:-}"

  if [ -n "$body" ]; then
    actual_status=$(curl -sf -o /dev/null -w "%{http_code}" \
      -X "$method" \
      -H "Content-Type: application/json" \
      -d "$body" \
      --max-time "$TIMEOUT" \
      "$url" 2>/dev/null) || actual_status="000"
  else
    actual_status=$(curl -sf -o /dev/null -w "%{http_code}" \
      -X "$method" \
      --max-time "$TIMEOUT" \
      "$url" 2>/dev/null) || actual_status="000"
  fi

  if [ "$actual_status" == "$expected_status" ]; then
    log_pass "$description (HTTP $actual_status)"
  else
    log_fail "$description — expected HTTP $expected_status, got $actual_status"
  fi
}

assert_json_field() {
  local description="$1"
  local url="$2"
  local field="$3"
  local expected_value="$4"

  actual_value=$(curl -sf --max-time "$TIMEOUT" "$url" 2>/dev/null | \
    python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('$field',''))" 2>/dev/null) || actual_value=""

  if [ "$actual_value" == "$expected_value" ]; then
    log_pass "$description (field '$field' = '$expected_value')"
  else
    log_fail "$description — expected '$field'='$expected_value', got '$actual_value'"
  fi
}

# ─── Run Tests ────────────────────────────────────────────────────────────────
echo ""
echo "════════════════════════════════════════"
echo "  Smoke Tests — $BASE_URL"
echo "════════════════════════════════════════"
echo ""

wait_for_app

# Health checks
assert_status  "Health check"              "$BASE_URL/health"        "200"
assert_status  "Liveness probe"            "$BASE_URL/health/live"   "200"
assert_status  "Readiness probe"           "$BASE_URL/health/ready"  "200"
assert_json_field "Health status is healthy" "$BASE_URL/health"     "status" "healthy"

# API endpoints
assert_status  "GET /api/v1/items"         "$BASE_URL/api/v1/items"  "200"
assert_status  "POST /api/v1/items"        "$BASE_URL/api/v1/items"  "201" "POST" '{"name":"Smoke Test Item"}'
assert_status  "POST invalid (no name)"    "$BASE_URL/api/v1/items"  "422" "POST" '{"description":"Missing name"}'
assert_status  "GET non-existent item"     "$BASE_URL/api/v1/items/99999" "404"

# 404 for unknown routes
assert_status  "Unknown route → 404"       "$BASE_URL/unknown-route" "404"

# Metrics endpoint (should not be public in prod — check firewall separately)
assert_status  "Metrics endpoint"          "$BASE_URL/metrics"       "200"

# ─── Summary ─────────────────────────────────────────────────────────────────
echo ""
echo "════════════════════════════════════════"
echo -e "  Results: ${GREEN}$PASS passed${NC} / ${RED}$FAIL failed${NC}"
echo "════════════════════════════════════════"
echo ""

if [ "$FAIL" -gt 0 ]; then
  echo -e "${RED}❌ Smoke tests FAILED. Rolling back deployment.${NC}"
  exit 1
fi

echo -e "${GREEN}✅ All smoke tests passed.${NC}"
exit 0
