# Server Debugging, Logs & Threshold Reference

This runbook teaches an agent how to pull production logs and SQLite snapshots using [`scripts/server.sh`](../../scripts/server.sh), interpret every log stream, recognize LLM failure signatures, and check exact system thresholds.

---

## 1. Pulling Production Logs & DB Snapshots (`scripts/server.sh`)

`scripts/server.sh` reads `NAMESERVER` (or `SERVER`), `REMOTE_DIR` (default `linkedin-watcher`), and uses `ssh.pem` from the repo root. Output is saved under `./data/server-logs/`.

### A. Fetch Logs (`logs`)

```bash
# Syntax: ./scripts/server.sh logs [SINCE_IST] [UNTIL_IST]
./scripts/server.sh logs "2026-11-30, 09:00AM" "2026-11-30, 01:30PM"
./scripts/server.sh logs "2026-11-30, 09:00AM"
./scripts/server.sh logs
```

**How it works:**
1. Converts `SINCE_IST` / `UNTIL_IST` from `Asia/Kolkata` (IST) to UTC ISO-8601 (`YYYY-MM-DDTHH:MM:SSZ`) unless the timestamp already ends with `Z`.
2. Runs `docker compose logs --no-color` on the remote host and saves to `./data/server-logs/watcher_<YYYYMMDD_HHMMSS>.log`.
3. **Automatic rotating-file fallback:** If `docker compose logs` returns empty output or starts *after* `SINCE_UTC` (e.g., container was recreated), the script automatically reads `data/logs/watcher.log*` (up to 5 backups × 10 MB) on the server and filters lines matching `^YYYY-MM-DD HH:MM:SS` within `[SINCE_UTC, UNTIL_UTC]`.

> **Timestamp gotcha:** Container logs use **UTC** (`%(asctime)s` inside Docker), even though `scripts/server.sh logs` accepts **IST** arguments and APScheduler cron triggers fire on `Asia/Kolkata` or `Europe/London` schedules. Always remember log line timestamps are UTC unless explicitly suffixed `IST`.

### B. Snapshot Live SQLite DB (`db`)

```bash
# Syntax: ./scripts/server.sh db [MON_DATE]
./scripts/server.sh db           # defaults to today's IST date, e.g. Nov30
./scripts/server.sh db Nov26     # saves ./data/server-logs/prod-watcher-Nov26.db
```

**How it works:**
- Runs `sqlite3.connect("file:/app/data/watcher.db?mode=ro", uri=True)` inside the running `watcher` container and uses Python's online `src.backup(dst)` API (safe with WAL mode) before streaming bytes locally to `./data/server-logs/prod-watcher-<MON_DATE>.db`.
- **Agent rule:** Always inspect downloaded DB snapshots **read-only**:
  ```bash
  .venv/bin/python -c '
  import sqlite3
  conn = sqlite3.connect("file:data/server-logs/prod-watcher-Nov30.db?mode=ro", uri=True)
  conn.row_factory = sqlite3.Row
  print([dict(r) for r in conn.execute("SELECT * FROM feed_health WHERE consecutive_failures > 0")])
  '
  ```

### C. Interactive SSH (`ssh`)

```bash
./scripts/server.sh ssh
```
Opens an interactive shell in `$REMOTE_DIR`. Prefer `logs` and `db` for investigation; avoid ad-hoc mutations on the live container.

---

## 2. Log Format & Stream Taxonomy

Configured in [`src/main.py`](../../src/main.py):
```text
%(asctime)s %(levelname)s %(name)s: %(message)s
```
Example: `2026-11-27 13:05:18,579 INFO src.sources.apify_profile: ...`

| Logger (`%(name)s`) | What It Means | Normal Signal vs. Failure Signal |
|---|---|---|
| `apscheduler.executors.default` | Job lifecycle (`Running job ...`, `executed successfully`) | Failure: `Job "..." raised an exception` or missed run-time warnings |
| `httpx` | Every outbound HTTP request & status code (`rsshub:1200`, `api.apify.com`, `api.groq.com`, Slack webhooks, Google Apps Script) | `HTTP/1.1 200 OK` / `201 Created` normal; `401`/`402`/`403`/`429`/`5xx` indicate auth, budget, rate-limit, or upstream issues. Note: `503` on `rsshub:1200` is normal **only** if followed by `RSSHub reports zero posts` |
| `src.scheduler` | Company polling (`<slug>: fetched N posts, M new/notified`), `run_health_check` (`data/watcher.db size: X.X MB`), `run_apify_health_check` | Failure: `fetch failed for <slug>` (with traceback), `failed to deliver Slack alert`, `failed to post apify health check report to Slack` |
| `src.sources.rsshub` | RSSHub feed fetch & XML parsing | Normal: `<slug>: RSSHub reports zero posts for this page (not an error)` (503 with body `"this route is empty"`). Warning: `RSSHub timed out ... retrying...`, `feed is malformed but N entries were salvaged`. Error (raised to `scheduler`): real `503`, `429`, `401/403`, or malformed XML with 0 entries |
| `src.sources.apify_profile` | Batched Apify actor `buIWk2uOUzTmcLsuB` calls (`Apify actor response ...`, `Apify actor returned N dataset items`) | Warning: `skipping unparseable Apify item` (single bad item skipped). Fatal exceptions raised: `ApifyAuthError` (401), `ApifyBudgetExhaustedError` (402 / 403 hard limit), `ApifyRateLimitedError` (429), `ApifyRequestError` (network/5xx) |
| `src.apify_token_pool` | Token rotation & SQLite `token_health` sync | Warning: `marking Apify token …<last4> as exhausted`. Never logs full tokens |
| `src.profiles` | Personal-profile polling (`run_profile_cycle`), sleep-window/cooldown filtering | Normal: `profiles: no active profiles outside cooldown / sleep window to fetch`, `post_id=... personal SKIP: ...`. Error: `profile batch fetch failed (...)` + Slack alert on fatal auth/budget errors |
| `src.internal_pages` | Internal page monitoring (`internal:<slug>: fetched N posts, M new/notified`) | Warning: `no webhook resolved for <slug>, skipping notify`. Error: `internal page fetch failed for <slug>` |
| `src.drafter` | Two-stage LLM pipeline: Call 1 (Triage), Call 2 (Drafting), `validate_comment` retries, Groq/Gemini HTTP & rate-limit handling | See **Section 3** below |
| `src.resilience` | Ordered failover wrapper (`call_with_failover`) across LLM keys/providers or Apify tokens | Warning: `backend '<label>' failed, trying next: <exc>` |
| `src.notifier` | Slack delivery, `dry_run` payload dumps, `ALERTS_DISABLED` suppression | Warning: `ALERTS_DISABLED — health alert suppressed, not sent to Slack: ...`, `Suppressed profile consecutive failure alert: ...` |
| `src.weekly_digest` | Weekly Apify analytics (`Task A (0–7 days)`, `Task B (backfill)`, `Task C`) & Google Sheets upsert | Error: `weekly digest fetch failed for <slug>`, `weekly digest aborted due to fatal Apify error`, `sheet write failed` |
| `src.trending_topics` | Weekly Google News/Trends RSS + LLM topic summary | Warning: `LLM topic summary generation failed; using deterministic fallback` |
| `src.daily_post` / `src.plan_bot` | Daily sample post generation & Slack Socket Mode content-plan bot | Warning: `LLM sample post generation failed; using fallback draft` |

---

## 3. What LLM Failure Logs Look Like (`src.drafter` + `src.resilience`)

Comment drafting uses a **2-call pipeline** (`_execute_drafting` in `src/drafter.py`) wrapped by `FailoverDrafter` and `safe_draft`:
- **Call 1 (Triage):** Classifies `PRIORITY` (`HIGH | MEDIUM | LOW`), `CATEGORY`, and `SUGGESTED_PROFILE`. If `LOW`, skips Call 2.
- **Call 2 (Drafting):** Generates 1–2 comment options, runs `validate_comment()`, and retries up to `MAX_RETRIES = 2` times if validation fails.

*(Note: If you are looking for **"Task A (0–7 days)"** in logs, that label also appears in `src.weekly_digest` for the current-week Google Sheet upsert step—separate from LLM drafting.)*

### Pattern 1: Groq Token-Budget Preemptive Failover (Healthy Recovery)
When Groq response headers show remaining tokens below `1500` and reset wait > `30.0s` (with backup keys/providers configured):
```text
INFO src.drafter: Groq response status=200 | reqs: 991/1000 | tokens: 1360/8000 | reset_tok: 49.8s | reset_req: 12m57.599s | retry_after: None
WARNING src.drafter: Groq token budget low (1360 remaining < 1500 needed, wait_time=50.8s > 30s) and alternatives available; failing over to next API key/provider
WARNING src.drafter: Backend groq[0] rate-limited, cooling down for 49.8s. Switching to next API key/provider...
WARNING src.resilience: backend 'groq[0]' failed, trying next: Groq token budget low (1360 remaining < 1500 needed); proactive failover (wait=50.8s)
INFO src.drafter: Groq LLM call attempt 1/3 for model=openai/gpt-oss-120b
```
**Diagnosis:** Normal multi-key/cross-provider failover; `groq[0]` is quarantined for `49.8s` and the next key (`groq[1]` or `gemini`) handles the post.

### Pattern 2: Reactive 429 Rate Limit (Groq or Gemini)
```text
WARNING src.drafter: Groq rate limit 429 hit | model=openai/gpt-oss-120b | rem_req=0/1000 | rem_tok=120/8000 | reset_sec=42.0s | retry_after=42
WARNING src.drafter: Backend groq rate-limited, cooling down for 42.0s. Switching to next API key/provider...
```
Or for Gemini:
```text
WARNING src.drafter: Gemini rate limit 429 hit | model=gemini-2.5-flash | cooldown=60.0s | message=...
```
If **no alternative keys/providers exist**, the provider sleeps and retries up to 3 attempts (`retries=2`):
```text
WARNING src.drafter: Groq rate limited (attempt 1/3), backing off with jitter for 44.2s (reset_tokens=42s)...
```
If `cooldown=3600.0s` appears on Gemini, `"per day"` was in the error message (daily RPD quota exhausted).

### Pattern 3: Validation Failure & Retry (Call 2 Soft Failure)
```text
WARNING src.drafter: post_id=7531425113515151360 attempt 1/2 comment A validation failed: ['contains em-dash "—"'] | bad_output='...'
INFO src.drafter: post_id=7531425113515151360 validation failed (["Option 1: contains em-dash \"—\""]); triggering Call 2 retry call (1/2)
```
If validation still fails after 2 retries:
```text
WARNING src.drafter: post_id=<id> unresolved violations for comment A after retry: [...] | bad_output=... | raw_response=...
```
**Result:** Comment falls back to `FAILURE_TEXT = "_(drafting failed — comment manually)_"`, Slack still receives the post card (`action="COMMENT"` if only one failed, or `"ERROR"` if fallback), and `store.record_draft()` is **skipped** when `result.comment == FAILURE_TEXT`.

### Pattern 4: Call 1 Triage Unparseable / Exhausted
```text
WARNING src.drafter: post_id=<id> triage attempt 1/3 produced unparseable output: '...'
ERROR src.drafter: post_id=<id> triage exhausted all 3 attempts; last_exc=None
WARNING src.drafter: post_id=<id> triage failed; suppressing Call 2 and returning fallback error
```
**Result:** `DraftResult(action="ERROR", comment="_(drafting failed — comment manually)_", skip_reason="Triage failed after retries")`. Check `COMPANY_TRIAGE_MAX_TOKENS` / `PROFILE_TRIAGE_MAX_TOKENS` (default `150` — `gpt-oss` models consume internal reasoning tokens, so too-low `max_tokens` can truncate output before `PRIORITY:`/`CATEGORY:` are emitted!).

### Pattern 5: Total Provider Exhaustion (Critical)
When every configured key across both Groq and Gemini fails (`ProviderAuthError` 401/403, `ProviderRateLimitedError` 429, `ProviderUnavailableError` 5xx/timeout, or `ProviderRequestError` 4xx):
```text
WARNING src.resilience: backend 'gemini[1]' failed, trying next: ...
ERROR src.drafter: drafting failed for post_id=<id>: all N backend(s) exhausted
```
**Side effect:** `FailoverDrafter` triggers `on_total_failure()` once per outage, sending to `ACCOUNT_HEALTH_SLACK_WEBHOOK_URL` (or `SLACK_WEBHOOK_URL`):
> `"AI drafting broken: every configured provider failed. Won't re-alert until this resolves."`
And when a subsequent draft succeeds:
> `"AI drafting recovered."`

---

## 4. Exact System Threshold Values

### LLM Drafting & Validation (`src/drafter.py`, `src/config.py`)
| Parameter / Rule | Exact Value / Formula | Source |
|---|---|---|
| HTTP / API call timeout | `180.0s` (`GeminiDrafter`, `GroqDrafter`) | `src/drafter.py` |
| Provider transport retries | `retries = 2` (3 total attempts per call) | `src/drafter.py` |
| Backoff formula (single-key) | `3.0 * (2 ** attempt) + uniform(1.5, 4.0)` (Groq 429 uses `max(backoff, min(reset_sec, 60.0) + uniform(0.5, 2.0))`) | `src/drafter.py` |
| Groq proactive token threshold | `min_tokens_needed = 1500`; fail over immediately if `has_alternatives` and `sleep_delay > 30.0s`; sleep cap `60.0s` | `src/drafter.py` |
| Gemini 429 cooldown | `3600.0s` if `"per day"` in error message, else `60.0s` | `src/drafter.py` |
| Triage / Validation retries | `MAX_RETRIES = 2` (3 triage attempts; 1 initial + 2 Call-2 validation retries) | `src/drafter.py` |
| Triage max tokens | `DEFAULT_TRIAGE_MAX_TOKENS = 150` (`COMPANY_TRIAGE_MAX_TOKENS` / `PROFILE_TRIAGE_MAX_TOKENS`) | `src/drafter.py` |
| Drafting max tokens | `DEFAULT_COMPANY_MAX_TOKENS = 220`, `DEFAULT_PROFILE_MAX_TOKENS = 160` (`Settings` defaults: `500` / `600`; `.env.example`: `250` / `160`; `gpt-oss` floor `250` with `reasoning_effort="low"`) | `src/drafter.py`, `src/config.py` |
| Comment length cap | `< 320` chars (`len(comment) >= 320` fails) | `src/drafter.py` |
| Sentence count | `1` or `2` sentences (split on `(?<=[.?])\s+`, must end with `.` or `?` ignoring trailing emojis) | `src/drafter.py` |
| Emoji cap | `<= 2` emojis per comment | `src/drafter.py` |
| Formatting bans | No double space `"  "`, no em-dash `"—"`, no trailing bare number (`"...work 5."`) | `src/drafter.py` |
| Banned phrases (13) | `"great post"`, `"great share"`, `"couldn't agree more"`, `"love this"`, `"amazing news"`, `"well deserved"`, `"congratulations"`, `"exciting times ahead"`, `"curious how"`, `"curious to see"`, `"curious if"`, `"wondering how"`, `"wondering if"` | `src/drafter.py` |

### Health, Dedupe, Polling & Cost Governance (`src/health.py`, `src/store.py`, `src/parsing.py`, `src/profiles.py`, `src/sources/`)
| Parameter / Rule | Exact Value | Source |
|---|---|---|
| Health check schedule | Mon–Fri `13:30 IST` (`HEALTH_CHECK_TIME`) | `src/config.py`, `src/scheduler.py` |
| Zero-success dead-man window | `24 hours` across all relevant rows in `company`, `profile`, or `internal page` | `src/health.py` |
| Consecutive failure alert | `consecutive_failures >= 3` (company & internal pages only; `check_consecutive=False` for profiles) | `src/health.py` |
| Feed staleness window | `7 days` (`company` / `internal`), `PROFILE_STALE_DAYS = 16` (`profile`) | `src/health.py`, `src/config.py` |
| DB size alert | `_DB_SIZE_ALERT_BYTES = 500 MB` (`500 * 1024 * 1024`) | `src/health.py` |
| Apify 24h call volume alert | `actual > ceil(1440 / PROFILE_POLL_INTERVAL_MIN) * 2.0` (`_APIFY_COST_ALERT_MULTIPLIER = 2.0`) | `src/health.py` |
| Apify batch & timeout | `MAX_AUTHOR_URLS_PER_CALL = 10`, timeout `180.0s` | `src/sources/apify_profile.py` |
| Apify token exhaustion | `remaining_usd <= 0.01` or `round(usage, 2) >= round(max_usage, 2)` or HTTP `401`/`402`/`403` hard limit | `src/apify_account.py`, `src/sources/apify_profile.py` |
| RSSHub timeout & retries | `RSSHUB_TIMEOUT = 45.0s`, `retries = 1` (`2.0s` sleep), politeness `uniform(2, 5)`s between accounts | `src/sources/rsshub.py`, `src/scheduler.py` |
| Post age cutoffs | `MAX_POST_AGE_HOURS = 6`, `INTERNAL_MAX_POST_AGE_HOURS = 48` | `src/config.py` |
| Dedupe & cooldown windows | `CONTENT_HASH_DEDUPE_WINDOW = 7 days`, `COMMENT_COOLDOWN_DAYS = 7` | `src/store.py`, `src/config.py` |
| Text truncation lengths | `CONTENT_HASH_PREFIX_CHARS = 200`, `EXCERPT_MAX_CHARS = 400`, `EXCERPT_DISPLAY_CHARS = 220` | `src/parsing.py`, `src/notifier.py` |
| Profile sleep windows (IST) | `IN`: `23:30–08:30`, `UK`: `04:30–13:00`, `US`: `12:30–20:30` (`OTHER`/empty = always awake) | `src/profiles.py` |

