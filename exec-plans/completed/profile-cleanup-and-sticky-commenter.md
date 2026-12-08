# Execution Plan: Remove "The Grocer" & Sticky `commenter_profile`

Status: **Planned**

---

## Task 1: Remove "The Grocer" (`thegrocer`)

### Goal
Stop polling **The Grocer** company page (and optionally its associated personal profiles) without leaving orphaned `feed_health` alerts.

### Steps
1. **Delete `- slug: thegrocer`** from [config/accounts.yml](../../../config/accounts.yml#L177-L182) (do **not** merely set `active: false`).
   - *Why:* On startup, `src/main.py` builds `active_slugs` from both `accounts` and `all_profiles` (including `active: false` entries) and calls `store.prune_orphaned_feed_health(active_slugs)`. Deleting the entry ensures `thegrocer` is automatically removed from `feed_health` so `check_health()` will not raise stale-feed alerts.
2. **(Optional)** Remove or review the 3 personal profiles in [config/profiles.yml](../../../config/profiles.yml) with `company_name: The Grocer` (around lines `699`, `2571`, `3725`).
3. **Restart the `watcher` container** to reload YAML and prune `feed_health`:
   ```bash
   docker compose restart watcher
   ```
4. **Verify** locally:
   ```bash
   .venv/bin/python -m pytest -q
   ```

---

## Task 2: Sticky `commenter_profile` & Reusable Resolver

### Goal
Build consistent, personalized relationships with each target (`account_slug`): if `Riddhi` commented on Person X's last post, `Riddhi` should comment on Person X's next post instead of a random persona (`Riddhi`, `Vitrag`, `Sambhav`). Company pages always use `GrowSights`.

### Design (DB-3 Compliant)
- **Keep `commenter_mode` (`'company'` | `'personal'`):** Per rule **DB-3** (additive-only schema, no drop/rename), `commenter_mode` remains in `seen_posts` and `engagement_log` to route prompt templates (`company_page.yml` vs `personal_profile.yml`) and `has_profile_post_with_hash()`.
- **Add `commenter_profile TEXT NOT NULL DEFAULT ''`** via `_migrate_columns` in `src/store.py` on both `seen_posts` and `engagement_log`.

### Implementation Steps
1. **Schema & Store (`src/store.py`):**
   - Add `("commenter_profile", "TEXT NOT NULL DEFAULT ''")` to `_SEEN_POSTS_NEW_COLUMNS` and `_ENGAGEMENT_LOG_NEW_COLUMNS`.
   - Update `record_post()` and `record_engagement_entry()` to accept and persist `commenter_profile: str = ""`.
   - Add `get_last_commenter_profile(self, account_slug: str) -> str | None` querying the most recent `NOTIFIED` row in `seen_posts` where `account_slug = ? AND commenter_profile != ''`.
2. **Reusable Resolver & Pipeline Wiring (`src/profiles.py`, `src/scheduler.py`):**
   - Resolve `voice` before calling `safe_draft`:
     1. Explicit `account.voice` from `config/profiles.yml` (if pinned)
     2. Otherwise `store.get_last_commenter_profile(post.account_slug)` (sticky persona from last notified post)
     3. Otherwise `None` (let LLM triage pick `Riddhi` / `Vitrag` / `Sambhav`, then persist that choice as `commenter_profile` for future posts).
   - For company pages (`src/scheduler.py`), persist `commenter_profile="GrowSights"`.
3. **Docs & Tests:**
   - Update `docs/database-schema.md` with the new `commenter_profile` column.
   - Add unit tests in `tests/test_store.py` and `tests/test_profiles.py` verifying sticky persona reuse across consecutive posts and additive migration on existing DBs.
   - Run `.venv/bin/python -m pytest -q` and `.venv/bin/python -m scripts.check_harness`.

