# Weekly digest: dynamic Apify lookback, database follower fallback, Google Sheets auto-fill

This change adds three interconnected features to the weekly digest pipeline. Dynamic `postedLimit` resolution ensures Apify always returns enough post history to extract author follower metadata even for inactive accounts. A database fallback in `process_account_metrics` recovers the most recent non-null follower count from prior snapshots when the current run returns none. A new Google Sheets auto-fill path (`_sheets_upsert`, `_build_sheets_payload`) POSTs post engagement data to per-account Apps Script Web Apps after each digest run, with a second "backfill" pass (Task B) refreshing the day 7–N engagement window. An `--account` CLI filter lets operators run the digest for a single account without modifying config.

**Watch for:** (1) **confirmed** — `ss` is an undefined variable in the Apps Script error path; the correct identifier is `spreadSheet`. This crashes on misconfigured tab names, which is precisely the one case the error message is meant to handle. (2) **confirmed** — the Apps Script Web App is deployed with `Who has access: Anyone` and performs no authentication on incoming POST requests; any actor with the URL can write arbitrary data to the sheet. (3) **confirmed** — `DIGEST_BACKFILL_DAYS=7` is blocked by `max(8, ...)` in config, but the `min > 7` documentation in `.env.example` is inconsistent with the enforcement; setting it to 8 produces a 1-day backfill window, which is probably not what users expect. (4) **confirmed** — `run_weekly_digest` end-to-end test patches `fetch_account_posts` but does not patch `_sheets_upsert`; the test exercises real Task A and Task B network calls (which silently skip due to missing `SHEETS_WEBHOOK_*` env vars), leaving the full Task A/B/C interaction path untested.

**Verdict**: NEEDS_CHANGES

---

## High-level view

The dynamic `postedLimit` resolution is a clean, simple design: bucket `now - start_dt` into four ranges and return the smallest Apify window that covers it, with a hard floor of `month` to guarantee follower metadata is always present. The database fallback for follower counts is a well-reasoned belt-and-suspenders: when Apify returns no posts (inactive account), the prior week's snapshot value is used with `followers_net = 0` and `wow_followers = 0.0`. This correctly preserves continuity without fabricating week-over-week movement.

The Google Sheets path introduces an unauthenticated outbound webhook per account, controlled by per-account env vars (`SHEETS_WEBHOOK_<SLUG>`). The design is intentionally opt-in: a missing env var silently skips sheet writes, which prevents errors from cascading. The Apps Script receives a full post list and upserts by URL. Both the script and the Python caller fail gracefully and route errors to Slack, not to exceptions — appropriate for a best-effort notification path.

The `--account` CLI filter applies to both the regular monitoring path (via `active_accounts`) and the digest path (via `digest_accounts`), but the two code sections have different error behavior: the digest path returns exit code 1 with a `FAILED:` message when the account is not found; the monitoring path only logs a warning and continues. A typo in `--account` during a manual monitoring run silently no-ops rather than fails visibly.

---

<details>
<summary>Issues (8)</summary>

1. **`ss` ReferenceError in Apps Script** — In `doPost`, the error branch on line 94 references `ss.getSheets()` but the variable is named `spreadSheet`. This throws a `ReferenceError` when the target tab is not found, replacing a descriptive error JSON with a runtime exception caught by the outer try/catch — the caller receives `{ "status": "error", "message": "ss is not defined" }` instead of the helpful tab-not-found message. Fix: replace `ss` with `spreadSheet`.

2. **Apps Script accepts unauthenticated writes** — The Web App is deployed as `Anyone` with no token or secret check. Anyone with the URL can upsert or append rows to the Google Sheet. Fix: add a shared secret parameter (e.g. a `token` field in the payload) and compare it against a Script Property set at deploy time; reject requests that fail the check.

3. **Apps Script does not validate `account_slug` against `TARGET_SHEET_NAME`** — The payload includes `account_slug` but the script never checks it against `TARGET_SHEET_NAME`. If the Python caller sends a GrowSights payload to the TechStaunch webhook URL (easy to misconfigure via copy-paste), data is silently written to the wrong sheet. Fix: add a guard `if (payload.account_slug && payload.account_slug.toUpperCase() !== TARGET_SHEET_NAME)` and return an error.

4. **`_sheets_upsert` does not validate Apps Script response shape** — After `resp.raise_for_status()`, the code calls `resp.json()` and logs `result.get("updated", "?")`. If the Apps Script returns `{"status": "error", "message": "..."}`, the Python caller logs it as success and returns `post_count`. Fix: check `result.get("status") == "error"` and route to `_send_sheets_error_notification`.

5. **`DIGEST_BACKFILL_DAYS` minimum enforcement is confusing** — `.env.example` documents the constraint as `must be > 7`, but `max(8, ...)` in `load_settings` allows `8`, which produces a 1-day backfill window (`8 - 7 = 1`). If the intent is a minimum useful window (e.g. 7 days), the floor should be `max(14, ...)`. Fix: clarify the intent in the comment, or raise the floor to match it.

6. **`run_weekly_digest` integration test does not cover Task A/B/C** — `test_run_weekly_digest_end_to_end` stubs `fetch_account_posts` but does not stub `_sheets_upsert`. The sheets calls silently no-op (missing `SHEETS_WEBHOOK_*`), so no assertion verifies that Task A, Task B, and Task C were attempted or skipped correctly. Fix: monkeypatch `_sheets_upsert` to a capture-list and assert call count and arguments; return non-empty posts from `fetch_account_posts` for at least one call.

7. **`week_start` in Task B payload is cosmetic today-date, not the backfill window** — In `_sheets_upsert`, `week_start` is computed as `datetime.now(_IST).strftime("%Y-%m-%d")` with a comment saying "cosmetic only". The Apps Script currently ignores `week_start`, so there is no functional bug today. However, if the Apps Script is ever extended to use `week_start` for deduplication or audit logging, the Task B calls will report an incorrect window date. Fix: thread the actual `week_start` or backfill window start date through to `_sheets_upsert` rather than computing today.

8. **`--account` filter silently no-ops in monitoring mode** — Passing `--account nonexistent` in digest mode returns exit code 1 with a `FAILED:` message. In monitoring mode, the same flag filters `active_accounts` to empty, logs a warning, and exits 0. A typo in `--account` during a manual monitoring run produces no visible error signal. Fix: add an exit-1 guard matching the digest path, or document the deliberate asymmetry.

</details>

---

<details>
<summary>Details</summary>

### Undefined variable `ss` in Apps Script error path

In `doPost`, after attempting to find the target sheet tab by name:

```js
if (!sheet) {
  return _json({
    status: "error",
    message: "Tab \"" + TARGET_SHEET_NAME + "\" not found. "
      + "Available tabs: " + ss.getSheets().map(...).join(", ")  // ← BUG: ss is undefined
  });
}
```

The variable holding the spreadsheet object is `spreadSheet` (declared four lines earlier), not `ss`. When the tab lookup fails — exactly the situation this error message is designed to diagnose — the code throws a `ReferenceError` instead. The outer `try/catch` in `doPost` catches it and returns `{ "status": "error", "message": "ss is not defined" }`, which tells the operator nothing useful about which tab was missing or which tabs are available. The fix is a one-character change: `ss` → `spreadSheet`.

### Unauthenticated Apps Script Web App endpoint

The deployment instructions in the script header specify `Who has access: Anyone`. There is no bearer token, no shared secret, and no IP restriction in `doPost`. The URL, if discovered or leaked (e.g. in a log, a screenshot, git history of a future `.env` commit), allows arbitrary upserts to the Google Sheet. Apps Script supports `ScriptApp.getScriptProperties()` to store secrets at deploy time — a simple check like `payload.token !== PropertiesService.getScriptProperties().getProperty("WEBHOOK_SECRET")` is sufficient and does not require OAuth. The Python side already has a `SHEETS_WEBHOOK_*` env var per account; a corresponding `SHEETS_WEBHOOK_SECRET_*` env var passed in the payload body would close this gap.

### Apps Script does not validate `account_slug` against `TARGET_SHEET_NAME`

The payload includes `account_slug` (e.g. `"growsights"`) but the script never checks it against `TARGET_SHEET_NAME` (e.g. `"TECHSTAUNCH"`). If the Python caller accidentally sends a GrowSights payload to the TechStaunch webhook URL, data is silently written to the wrong sheet. This can happen if env var keys are copy-pasted in the wrong order. A single `if (payload.account_slug && payload.account_slug.toUpperCase() !== TARGET_SHEET_NAME)` guard would catch this misconfiguration at write time rather than surfacing it as stale engagement numbers in a review.

### Apps Script response error status not checked by Python caller

`_sheets_upsert` calls `resp.raise_for_status()` (which only fires on HTTP 4xx/5xx), then reads `resp.json()` and logs the result. If Apps Script returns HTTP 200 with `{ "status": "error", "message": "Column not found in sheet: \"Reactions\"" }`, the Python caller logs it as a successful write and returns `post_count`. The `_send_sheets_error_notification` path is bypassed. The error surface is limited to the Python logs — no Slack notification reaches the account owner. The fix is to check `result.get("status") == "error"` after parsing the JSON and route it through `_send_sheets_error_notification`.

### Task A/B/C sheets path not exercised by integration test

`test_run_weekly_digest_end_to_end` stubs `fetch_account_posts` and `send_slack_message` but leaves `_sheets_upsert` live. During the test, `_sheets_upsert` is called for Task A (the mock returns `[]` posts, so it short-circuits on `post_count == 0`), and the Task B fetch also returns `[]`, so neither task writes anything. `_send_sheets_update_notification` is never reached. The test asserts that Slack was called but has no coverage of whether Task A, B, or C were invoked, with what arguments, or what the backfill window was. A minimal addition: monkeypatch `_sheets_upsert` to record calls, set `fetch_account_posts` to return a non-empty list for one call, and assert that Task A was attempted with the correct post list.

### `week_start` payload field is misleading for Task B

In `_sheets_upsert`:

```python
# Re-use today's week_start as the snapshot label (cosmetic only in payload).
week_start = datetime.now(_IST).strftime("%Y-%m-%d")
payload = _build_sheets_payload(account.slug, week_start, posts)
```

For Task B (backfill of day 7–15), `week_start` will be the current day's date, not the start of the backfill window. The Apps Script ignores `week_start` today, so there is no runtime impact. The `_build_sheets_payload` signature already accepts `week_start` as a parameter, and the field appears in the documented payload shape — if the Apps Script is later extended to use it for deduplication or audit logging, Task B calls will silently report the wrong window. The call site in `run_weekly_digest` already has the real `week_start` string; threading it through to `_sheets_upsert` costs nothing and removes the ambiguity.

### `--account` filter fails differently across modes

Digest mode (`--digest-once`, `--digest-dry-run`) with an unknown slug returns exit code 1 and prints `FAILED: account '...' not found`. The monitoring path filters `active_accounts` to empty, logs a warning at `WARNING` level, and continues — exiting 0 after doing nothing. The failure mode difference is undocumented; a typo in `--account` during a manual monitoring run produces no visible error signal.

</details>

---

<details>
<summary>File map</summary>

- `src/weekly_digest.py` — `_resolve_posted_limit` (dynamic Apify window), database follower fallback in `process_account_metrics`, Task A/B/C sheets flow in `run_weekly_digest`, `_sheets_upsert`, `_build_sheets_payload`, `_resolve_sheets_webhook`, `_send_sheets_error_notification`, `_send_sheets_update_notification`
- `src/store.py` — `get_latest_known_followers`: new method returning most recent non-null `followers_total` for an account, with optional `before_week_start` cutoff
- `src/config.py` — `digest_backfill_days: int = 15` field on `Settings`; `max(8, int(...))` enforcement in `load_settings`
- `src/main.py` — `--account` CLI argument; filter applied to both `active_accounts` (monitoring) and `digest_accounts` (digest), with exit-1 guard on digest path
- `config/sheets_app_script.js` — new Google Apps Script: `doPost` upsert-by-URL, `_ensureLastUpdatedColumn`, `_buildUrlIndex`, `_setCell`, `_nowIst`, `_colIndex`, `_getHeaders`
- `config/weekly_digest.yml` — URL correction for Riddhi account (`riddhi` → `parekhriddhi`)
- `.env.example` — `SHEETS_WEBHOOK_*` and `DIGEST_BACKFILL_DAYS` documentation
- `tests/test_weekly_digest.py` — tests for `_sheets_upsert`, `_send_sheets_update_notification`, `_resolve_posted_limit`, dynamic `postedLimit` in `fetch_account_posts`, database follower fallback in `process_account_metrics`, `ApifyRequestError` on error item
- `tests/test_store.py` — tests for `get_latest_known_followers` with null-skipping and `before_week_start` cutoff
- `tests/test_main.py` — tests for `--account` filter (found and not-found cases)
- `tests/test_plan_bot.py` — `autouse` fixture to clean `MARKETING_IDEAS_ALLOWED_USER_IDS` env var between tests

Full diff: `git diff origin/kushal/multiple_companies..HEAD`

</details>
