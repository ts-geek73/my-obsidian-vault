# Database Schema & Resolution Playbook (`data/watcher.db`)

All persistence lives in SQLite (`data/watcher.db`, or downloaded production snapshots `./data/server-logs/prod-watcher-<MON_DATE>.db`). Defined in [`src/store.py`](../src/store.py) with `PRAGMA journal_mode=WAL` and `PRAGMA busy_timeout=10000`. Schema changes are **additive-only** (`CREATE TABLE IF NOT EXISTS` + `_migrate_columns`).

> **Safety Rule:** Always inspect production DB snapshots read-only (`file:path?mode=ro` with `uri=True`). Never mutate `data/watcher.db` from tests or ad-hoc probes.

---

## Table Inventory (All 16 Tables)

### 1. Core Post Monitoring, Drafting & Engagement Pipeline

#### `accounts`
- **Columns:** `slug TEXT PRIMARY KEY`, `url TEXT NOT NULL`, `type TEXT NOT NULL`, `tier TEXT NOT NULL`, `display_name TEXT NOT NULL`, `active INTEGER NOT NULL DEFAULT 1`
- **Purpose:** Optional/legacy accounts table in `SCHEMA`; runtime configuration of monitored company pages is loaded declaratively from `config/accounts.yml` via `load_accounts()`.
- **Troubleshooting use-case:** Check if legacy tooling wrote rows here; always treat `config/accounts.yml` and `config/profiles.yml` as the active config source of truth.

#### `seen_posts`
- **Columns:** `post_id TEXT PRIMARY KEY`, `account_slug TEXT NOT NULL`, `url TEXT NOT NULL`, `content_hash TEXT NOT NULL`, `published_at TEXT`, `excerpt TEXT NOT NULL`, `first_seen_at TEXT NOT NULL`, `notified INTEGER NOT NULL DEFAULT 0`
- **Additive columns (`_SEEN_POSTS_NEW_COLUMNS`):** `icp_tier TEXT NOT NULL DEFAULT 'B'`, `priority TEXT NOT NULL DEFAULT 'UNSCORED'`, `priority_reason TEXT`, `action TEXT NOT NULL DEFAULT 'NOTIFIED'`, `commenter_mode TEXT NOT NULL DEFAULT 'company'`, `commenter_profile TEXT NOT NULL DEFAULT ''`, `category TEXT NOT NULL DEFAULT ''`
- **Index:** `idx_seen_posts_hash ON seen_posts(content_hash, first_seen_at)`
- **Purpose:** Primary two-layer deduplication (`post_id` and 7-day `account_slug + content_hash`), cooldown gating, and audit trail for **both** company pages (`commenter_mode='company'`) and personal profiles (`commenter_mode='personal'`).
- **Key `action` values:** `NOTIFIED`, `SKIPPED`, `COOLDOWN_SUPPRESSED`.
- **Resolution use-cases:**
  - *Why was a post NOT sent to Slack?* Check whether it was recorded as `SKIPPED` (low priority, empty excerpt, or repost of profile post), `COOLDOWN_SUPPRESSED`, or missed entirely (too old / fetch failure).
  - *Why is an account in 7-day cooldown?* `is_in_cooldown()` checks `notified = 1 AND action = 'NOTIFIED' AND (priority IS NULL OR priority != 'LOW') AND first_seen_at >= cutoff`.

#### `drafts`
- **Columns:** `id INTEGER PRIMARY KEY AUTOINCREMENT`, `post_id TEXT NOT NULL REFERENCES seen_posts(post_id)`, `variant TEXT NOT NULL`, `text TEXT NOT NULL`, `model TEXT NOT NULL`, `created_at TEXT NOT NULL`
- **Purpose:** Stores generated comments (`variant='SINGLE'` in the current pipeline; `'A'`/`'B'` in legacy rows). Used by `get_recent_comments_for_context()` (last 3 `'SINGLE'` rows per `account_slug`) to prevent repetitive comment angles.
- **Resolution use-cases:**
  - *Did LLM drafting fail (`FAILURE_TEXT`)?* `scheduler.py` and `profiles.py` skip `record_draft()` when `result.comment == FAILURE_TEXT`. A `seen_posts` row with `action='NOTIFIED'` and **no matching `drafts` row** proves the post went to Slack with the manual-comment fallback (`_(drafting failed — comment manually)_`).
  - *Which provider/model produced recent comments?* Inspect `model` (`groq:...` vs `gemini:...`).

#### `engagement_log`
- **Columns:** `post_id TEXT PRIMARY KEY`, `commented_at TEXT`, `draft_used TEXT`, `notes TEXT`
- **Additive columns (`_ENGAGEMENT_LOG_NEW_COLUMNS`):** `account_slug TEXT`, `commenter_mode TEXT`, `commenter_profile TEXT NOT NULL DEFAULT ''`, `comment_text TEXT`, `impressions INTEGER DEFAULT 0`, `reactions INTEGER DEFAULT 0`, `replies INTEGER DEFAULT 0`, `profile_visits INTEGER DEFAULT 0`, `conversations_started INTEGER DEFAULT 0`, `updated_at TEXT`
- **Purpose:** Initialized when a post is notified (`record_engagement_entry`); post-comment outcome metrics are recorded later via `scripts/log_outcome.py` and reviewed via `scripts/review_metrics.py`.
- **Resolution use-cases:** Audit which notified posts had manual outcomes logged vs. pending review.

---

### 2. Feed Health, Token Health & Cost Governance

#### `feed_health`
- **Columns:** `account_slug TEXT PRIMARY KEY`, `last_attempt_at TEXT`, `last_success_at TEXT`, `last_error TEXT`, `consecutive_failures INTEGER NOT NULL DEFAULT 0`, `source TEXT NOT NULL DEFAULT 'company'`
- **Purpose:** Tracks fetch health for company pages (`source='company'`) and personal profiles (`source='profile'`). Read by `src/health.py`'s daily dead-man switch. Orphans not in `accounts.yml` or `profiles.yml` are pruned at startup (`prune_orphaned_feed_health`).
- **Resolution use-cases:**
  - *Why did `health_check` send a Slack alert?* Inspect `consecutive_failures >= 3`, `last_success_at` older than 7 days (`company`) or `PROFILE_STALE_DAYS` (16 days, `profile`), and `last_error` for exact RSSHub/Apify error strings.

#### `apify_call_log`
- **Columns:** `id INTEGER PRIMARY KEY AUTOINCREMENT`, `called_at TEXT NOT NULL`
- **Purpose:** Records one UTC timestamp per Apify batch-fetch attempt (`src/profiles.py`), win or lose.
- **Resolution use-cases:**
  - *Why did `health.py` trigger `"Apify call volume unusually high"`?* Count rows in the last 24h and compare against `ceil(1440 / PROFILE_POLL_INTERVAL_MIN) * 2.0` to spot runaway retries or misconfigured cron/interval settings.

#### `token_health`
- **Columns:** `token_hash TEXT PRIMARY KEY`, `token_hint TEXT NOT NULL`, `status TEXT NOT NULL`, `last_checked_at TEXT NOT NULL`, `reset_at TEXT`
- **Purpose:** Persistent health state (`active` vs `exhausted`) and billing-cycle `reset_at` (UTC) for configured `APIFY_TOKEN` entries. `token_hash` is a 16-char SHA-256 prefix; `token_hint` is `…<last4>`. Synced by `ApifyTokenPool` and `run_apify_health_check()`.
- **Resolution use-cases:**
  - *Why are Apify profile polls failing with `"all configured Apify tokens are exhausted"`?* Query `token_health` to see which tokens are `exhausted` and when `reset_at` expires.

---

### 3. Internal Company-Page Pipeline (Isolated — DB-5)

#### `internal_seen_posts`
- **Columns:** `post_id TEXT PRIMARY KEY`, `account_slug TEXT NOT NULL`, `url TEXT NOT NULL`, `content_hash TEXT NOT NULL`, `published_at TEXT`, `excerpt TEXT NOT NULL`, `first_seen_at TEXT NOT NULL`, `notified INTEGER NOT NULL DEFAULT 0`
- **Index:** `idx_internal_seen_posts_hash ON internal_seen_posts(content_hash, first_seen_at)`
- **Purpose:** Standalone dedupe table for `config/internal_pages.yml` (`src/internal_pages.py`) so internal alerts never collide with `seen_posts` or trigger AI drafting.
- **Resolution use-cases:** Verify whether an internal post was already seen (`notified=1`) or recorded silently when `webhook_env` was unset (`notified=0`).

#### `internal_feed_health`
- **Columns:** `account_slug TEXT PRIMARY KEY`, `last_attempt_at TEXT`, `last_success_at TEXT`, `last_error TEXT`, `consecutive_failures INTEGER NOT NULL DEFAULT 0`
- **Purpose:** Tracks fetch health for `config/internal_pages.yml` independently of `feed_health`. Checked by `src/health.py`.
- **Resolution use-cases:** Diagnose `"Internal page <slug> has failed N fetches in a row"` alerts.

---

### 4. Weekly Metrics Digest & Content Plan Bot Pipeline

#### `content_plan`
- **Columns:** `week_start TEXT NOT NULL`, `account_slug TEXT NOT NULL`, `owner_id TEXT NOT NULL`, `planned_count INTEGER NOT NULL DEFAULT 0`, `topics TEXT NOT NULL DEFAULT ''`, `updated_at TEXT NOT NULL`, `PRIMARY KEY (week_start, account_slug)`
- **Purpose:** Stores weekly planned post counts and topic lists submitted by owners via the Slack Socket Mode `/plan` modal (`src/plan_bot.py`), joined by `weekly_digest.py` to compute planned vs. published status.
- **Resolution use-cases:** Verify if an account owner submitted their weekly plan before Monday digest/nudge reminders fired.

#### `marketing_ideas`
- **Columns:** `week_start TEXT PRIMARY KEY`, `owner_id TEXT NOT NULL`, `post_ideas TEXT NOT NULL DEFAULT ''`, `blog_topics TEXT NOT NULL DEFAULT ''`, `pr_angles TEXT NOT NULL DEFAULT ''`, `updated_at TEXT NOT NULL`
- **Purpose:** Stores weekly marketing ideas (`Hot Topics`, `Blog Topics`, `PR Angles`) submitted via `/marketing-ideas` (`src/plan_bot.py`).
- **Resolution use-cases:** Check whether marketing ideas were captured for a given `week_start`.

#### `weekly_snapshot`
- **Columns:** `week_start TEXT NOT NULL`, `account_slug TEXT NOT NULL`, `owner_id TEXT NOT NULL DEFAULT ''`, `status TEXT NOT NULL`, `status_reason TEXT NOT NULL DEFAULT ''`, `posts_planned INTEGER`, `posts_published INTEGER NOT NULL DEFAULT 0`, `reactions INTEGER NOT NULL DEFAULT 0`, `comments INTEGER NOT NULL DEFAULT 0`, `shares INTEGER NOT NULL DEFAULT 0`, `followers_total INTEGER`, `followers_net INTEGER`, `top_post_url TEXT`, `top_post_reactions INTEGER NOT NULL DEFAULT 0`, `top_post_comments INTEGER NOT NULL DEFAULT 0`, `top_post_shares INTEGER NOT NULL DEFAULT 0`, `wow_posts REAL`, `wow_reactions REAL`, `wow_comments REAL`, `wow_shares REAL`, `wow_followers REAL`, `captured_at TEXT NOT NULL`, `PRIMARY KEY (week_start, account_slug)`
- **Purpose:** Stores per-account weekly rollup metrics and Week-over-Week (`wow_*`) deltas for `src/weekly_digest.py` (`status` is `'ok'` or `'no_data'`). Also provides historical `followers_total` fallback via `get_latest_known_followers()`.
- **Resolution use-cases:** Debug missing WoW numbers, `no_data` statuses (`status_reason`), or null `followers_total` carry-forwards.

#### `post_snapshot`
- **Columns:** `week_start TEXT NOT NULL`, `account_slug TEXT NOT NULL`, `post_urn TEXT NOT NULL`, `url TEXT NOT NULL`, `published_at TEXT`, `post_type TEXT NOT NULL DEFAULT 'post'`, `reactions INTEGER NOT NULL DEFAULT 0`, `comments INTEGER NOT NULL DEFAULT 0`, `shares INTEGER NOT NULL DEFAULT 0`, `captured_at TEXT NOT NULL`, `PRIMARY KEY (post_urn, week_start)`
- **Purpose:** Per-post engagement snapshots collected during weekly digest runs (`src/weekly_digest.py`).
- **Resolution use-cases:** Verify which individual posts were counted in a given `week_start` rollup or backfilled to Google Sheets.

#### `weekly_digest_health`
- **Columns:** `account_slug TEXT PRIMARY KEY`, `last_attempt_at TEXT`, `last_success_at TEXT`, `last_error TEXT`, `consecutive_failures INTEGER NOT NULL DEFAULT 0`
- **Purpose:** Tracks per-account fetch/processing health for `src/weekly_digest.py`.
- **Resolution use-cases:** Diagnose why a weekly digest account failed or had `no_data`.

---

### 5. Trending Topics & Daily Post Reminders Pipeline

#### `weekly_trending_topics`
- **Columns:** `id INTEGER PRIMARY KEY AUTOINCREMENT`, `week_start TEXT NOT NULL`, `created_at TEXT NOT NULL`, `account_slug TEXT NOT NULL`, `category TEXT NOT NULL`, `headline TEXT NOT NULL`, `source_url TEXT NOT NULL`, `item_index INTEGER NOT NULL`, `suggested_topic TEXT NOT NULL`, `suggested_hook TEXT NOT NULL`, `UNIQUE(week_start, account_slug, item_index)`
- **Additive columns (`_WEEKLY_TRENDING_TOPICS_NEW_COLUMNS`):** `articles_count INTEGER NOT NULL DEFAULT 1`, `search_volume TEXT NOT NULL DEFAULT ''`, `summary TEXT NOT NULL DEFAULT ''`
- **Index:** `idx_trending_topics_week_slug ON weekly_trending_topics(week_start, account_slug)`
- **Purpose:** Idempotently stores Monday `08:30 IST` trending topics discovered by `src/trending_topics.py` (used later by daily reminders and Google Sheets sync).
- **Resolution use-cases:** Check if topics were generated for the current `week_start` before daily reminders fire.

#### `daily_post_reminders`
- **Columns:** `id INTEGER PRIMARY KEY AUTOINCREMENT`, `date_str TEXT NOT NULL`, `account_slug TEXT NOT NULL`, `weekday TEXT NOT NULL`, `topic TEXT NOT NULL`, `draft_post TEXT NOT NULL`, `news_links TEXT NOT NULL`, `search_volume TEXT NOT NULL`, `channel_id TEXT NOT NULL`, `message_ts TEXT NOT NULL`, `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`, `UNIQUE(date_str, account_slug)`
- **Index:** `idx_daily_post_reminders_date_slug ON daily_post_reminders(date_str, account_slug)`
- **Purpose:** Tracks daily `09:00 IST` reminder Slack messages (`channel_id` + `message_ts`) so `src/plan_bot.py` can regenerate and `chat.update` the draft in-place when an owner clicks regenerate.
- **Resolution use-cases:** Debug missing daily post DMs or `chat_update failed` warnings when `message_ts` is stale or missing.

---

## Diagnostic Read-Only SQL Playbook

Run these against a downloaded snapshot (`data/server-logs/prod-watcher-<MON_DATE>.db`) opened with `?mode=ro`:

```sql
-- 1. Check all failing feeds across company, profile, and internal pipelines
SELECT 'feed_health' AS tbl, account_slug, source, consecutive_failures, last_success_at, last_error
FROM feed_health WHERE consecutive_failures > 0 OR last_error IS NOT NULL
UNION ALL
SELECT 'internal_feed_health', account_slug, 'internal', consecutive_failures, last_success_at, last_error
FROM internal_feed_health WHERE consecutive_failures > 0 OR last_error IS NOT NULL;

-- 2. Find posts notified WITHOUT a saved LLM draft (indicates FAILURE_TEXT fallback)
SELECT s.first_seen_at, s.account_slug, s.commenter_mode, s.post_id, s.url
FROM seen_posts s
LEFT JOIN drafts d ON s.post_id = d.post_id
WHERE s.action = 'NOTIFIED' AND d.id IS NULL
ORDER BY s.first_seen_at DESC LIMIT 20;

-- 3. Inspect recent post outcomes (NOTIFIED vs SKIPPED vs COOLDOWN_SUPPRESSED)
SELECT action, commenter_mode, priority, COUNT(*) AS cnt
FROM seen_posts
WHERE first_seen_at >= datetime('now', '-7 days')
GROUP BY action, commenter_mode, priority;

-- 4. Check Apify token pool health & 24h call volume
SELECT token_hint, status, last_checked_at, reset_at FROM token_health;
SELECT COUNT(*) AS calls_last_24h FROM apify_call_log WHERE called_at >= datetime('now', '-24 hours');

-- 5. Check weekly digest failures & recent snapshots
SELECT * FROM weekly_digest_health WHERE consecutive_failures > 0 OR last_error IS NOT NULL;
SELECT week_start, account_slug, status, posts_planned, posts_published, status_reason
FROM weekly_snapshot ORDER BY week_start DESC, account_slug LIMIT 20;
```

