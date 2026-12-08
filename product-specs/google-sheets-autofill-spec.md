# Google Sheets Auto-Fill for Weekly Digest
### Feature Spec · linkedin-watcher

---

## 1. Summary

Every time the Monday Weekly Digest runs and posts to Slack, it also writes
each account's post details into a dedicated Google Sheet. Posts fetched are
those published within a configurable window (default **15 days**, controlled
via env var). Each account (GrowSights, TechStaunch, Riddhi) has its own
separate sheet destination.

---

## 2. Goals

| # | Goal |
|---|------|
| G1 | On every digest run, write post-level rows to Google Sheets for each active digest account |
| G2 | Post window is configurable via `DIGEST_POST_WINDOW_DAYS` env var (default `15`) |
| G3 | Each account maps to its own Google Sheet (separate Spreadsheet ID per account) |
| G4 | Rows are appended — full history builds up over time; no destructive overwrites |
| G5 | Sheet write is non-blocking to Slack — a Sheets failure does not suppress the Slack message |
| G6 | Credentials live in `.env` as a path to a Google Service Account JSON key |

---

## 3. Open Decisions  ⚠️ Needs Your Answer

> Fill these in before implementation starts.

| # | Question | Default assumed in this doc |
|---|----------|-----------------------------|
| D1 | One Spreadsheet file per account, or one file with 3 tabs? | **One file per account** (3 separate Spreadsheet IDs) |
| D2 | Do you want likes + other reactions as separate columns, or just total reactions? | **Total reactions only** (can be changed) |
| D3 | Should the Slack weekly window (Mon–Sun) stay as-is, and the 15-day window only affect which posts go to Sheets? | **Yes — Slack keeps Mon–Sun; Sheets uses 15-day window** |
| D4 | Service Account JSON — already have one, or need to create? | Assumed you'll create one (steps in §8) |

---

## 4. New Environment Variables

```
# Google Sheets integration
GOOGLE_SERVICE_ACCOUNT_JSON=/path/to/service_account.json   # required
SHEETS_ENABLED=true                                          # default: false

# Per-account Spreadsheet IDs (get from the sheet URL)
SHEETS_SPREADSHEET_ID_GROWSIGHTS=1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms
SHEETS_SPREADSHEET_ID_TECHSTAUNCH=<your-spreadsheet-id>
SHEETS_SPREADSHEET_ID_RIDDHI=<your-spreadsheet-id>

# Post fetch window for Sheets (in days). Slack digest window is unaffected.
DIGEST_POST_WINDOW_DAYS=15                                   # default: 15
```

---

## 5. Sheet Structure (Per Account)

Each spreadsheet gets one tab named **`Posts`**.  
Rows are appended on every digest run. First row is a frozen header.

### Column Layout

| Col | Header | Source | Example |
|-----|--------|--------|---------|
| A | `Week` | `week_start` from digest | `2026-10-26` |
| B | `Published Date` | `published_at` (IST, `DD MMM YYYY`) | `22 Oct 2026` |
| C | `Published Time` | `published_at` (IST, `HH:MM`) | `10:35` |
| D | `Post Title` | First 5 words of post text | `Our new product is live` |
| E | `Post URL` | Direct LinkedIn URL | `https://linkedin.com/...` |
| F | `Reactions` | Total reactions | `42` |
| G | `Comments` | Comment count | `11` |
| H | `Shares` | Share / repost count | `3` |
| I | `Top Post` | `✅` if highest engagement that week, else `—` | `✅` |
| J | `Digest Run At` | UTC timestamp of the digest run | `2026-10-26 03:45 UTC` |

> **Note:** If D2 is changed to split likes/reactions, add columns `Likes` and
> `Other Reactions` after `Reactions` and shift the remaining columns.

---

## 6. What Changes in the Codebase

### 6.1 `src/config.py`
- Add new fields to `Settings` dataclass:
  - `sheets_enabled: bool`
  - `google_service_account_json: str`
  - `digest_post_window_days: int` (default `15`)
  - `sheets_spreadsheet_ids: dict[str, str]` — keyed by account slug
- Load them in `load_settings()` from env vars defined in §4.

### 6.2 `src/sheets_writer.py` *(new file)*
Responsible for all Google Sheets I/O.

```
sheets_writer.py
├── build_sheet_rows(account_slug, metrics, week_start, run_at) → list[list]
│     Converts AccountWeeklyMetrics → list of row arrays matching §5 columns.
│
├── ensure_header(sheet_service, spreadsheet_id, tab_name)
│     Checks if row 1 is the header; writes it if the sheet is empty.
│
└── append_rows(sheet_service, spreadsheet_id, tab_name, rows)
      Calls sheets.spreadsheets.values.append (valueInputOption=RAW,
      insertDataOption=INSERT_ROWS).
```

Key design decisions:
- Uses `google-auth` + `googleapiclient` (standard Google client libs).
- Service Account JSON is loaded once at startup; client is reused.
- Tab name defaults to `Posts` but is configurable per account in `weekly_digest.yml` (future, not in this phase).
- Duplicate guard: before appending, check if a row with the same `post_urn` + `week_start` already exists in the last 500 rows. Skip if found (makes re-runs idempotent).

### 6.3 `src/weekly_digest.py`
- In `fetch_account_posts()`: add a second date-window fetch path.
  - Slack path: existing Mon–Sun window from `get_week_window()`.
  - Sheets path: `now - DIGEST_POST_WINDOW_DAYS` to `now`.
  - The two can share one Apify call by fetching the wider window and slicing for Slack separately.
- In `run_weekly_digest()`: after `send_slack_message()` succeeds (or is skipped by dry_run), call `write_digest_to_sheets()` in a `try/except` that logs errors but never raises.

### 6.4 `config/weekly_digest.yml`
- Optional: add `spreadsheet_id` per account as a YAML override (falls back to env var).

### 6.5 `requirements.txt`
Add:
```
google-auth==2.37.0
google-api-python-client==2.166.0
```

---

## 7. Task Breakdown (Implementation Order)

```
Task 1 — Config & env wiring
  - Add new Settings fields (§6.1)
  - Add new env vars to .env.example
  - Update load_settings() and validate SHEETS_ENABLED prereqs

Task 2 — sheets_writer.py (new file)
  - Google auth setup (Service Account)
  - ensure_header()
  - build_sheet_rows()
  - append_rows() with duplicate guard

Task 3 — weekly_digest.py changes
  - Widen fetch window to DIGEST_POST_WINDOW_DAYS for Sheets
  - Slice Slack posts to Mon–Sun as before
  - Call sheets_writer after Slack, wrapped in try/except

Task 4 — weekly_digest.yml (optional per-account spreadsheet_id)

Task 5 — Manual test / dry run validation
  - Set SHEETS_ENABLED=true, DRY_RUN=true → confirm rows logged but not written
  - Set DRY_RUN=false → confirm rows appear in the sheet
```

---

## 8. Google Setup Steps (One-Time)

1. Go to [Google Cloud Console](https://console.cloud.google.com/) → create a project (or reuse one).
2. Enable the **Google Sheets API** for that project.
3. Create a **Service Account** → generate a JSON key → download it.
4. Set `GOOGLE_SERVICE_ACCOUNT_JSON=/absolute/path/to/key.json` in `.env`.
5. For each account, create a Google Sheet:
   - Name the first tab `Posts`.
   - Share the sheet with the Service Account email (e.g. `digest-bot@your-project.iam.gserviceaccount.com`) with **Editor** access.
   - Copy the Spreadsheet ID from the URL (`https://docs.google.com/spreadsheets/d/<THIS_PART>/edit`) and set it in `.env`.

---

## 9. Failure Handling

| Failure | Behaviour |
|---------|-----------|
| Sheets API auth error | Log `ERROR`, skip sheet write, Slack is unaffected |
| Spreadsheet ID missing for account | Log `WARNING`, skip that account's sheet write only |
| API quota / rate limit (429) | Log `WARNING`, skip — retry next Monday naturally |
| Slack send fails | Sheets write is also skipped (Sheets runs after Slack) |
| `SHEETS_ENABLED=false` | Entire sheet-write path is bypassed silently |

---

## 10. Out of Scope (This Phase)

- Historical backfill of past weeks
- Real-time / non-Monday writes
- Formatting (colors, charts) in the sheet
- Multiple tabs per account (one tab per week)
- LinkedIn Official Pages API (Option B from the capacity doc)
