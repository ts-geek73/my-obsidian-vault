# Investigation: Cross-Account Content Hash Collision

## Overview

When **George Nott** published an article on LinkedIn about Sainsbury’s, Ocado, M&S, and Meta's AI agent *Muse*, his employer's company page (**The Grocer**) reposted it shortly before George Nott's personal profile was polled.

Because **The Grocer** was in an active 7-day comment cooldown, the watcher suppressed the company page repost. However, 10 minutes later, when George Nott's personal profile was fetched, the watcher discarded his original post as a "duplicate", leaving neither post drafted or notified on Slack.

---

## Incident Timeline (Nov 24, 2026)

| Time (UTC / IST) | Component | Event |
| :--- | :--- | :--- |
| **10:34 UTC** (04:04 PM IST) | LinkedIn | **George Nott** publishes the original post on LinkedIn (`post_id = 7530941818117529600`). |
| **~12:05 UTC** (~05:35 PM IST) | LinkedIn | **The Grocer** company page reposts / shares George Nott's post. |
| **12:10 UTC** (05:40 PM IST) | `run_cycle` (Company Pages) | Watcher fetches `thegrocer` via RSSHub. Detects 7-day cooldown (notified 4 days ago). Marks repost as `COOLDOWN_SUPPRESSED` and writes `content_hash = babfb304...` to `seen_posts`. |
| **12:21 UTC** (05:51 PM IST) | `run_profile_cycle` (Profiles) | Apify actor polls George Nott's profile (`george-nott-87710079`). Successfully returns the post. |
| **12:30 UTC** (06:00 PM IST) | `src.profiles` (Dedupe & Draft) | Watcher evaluates George Nott's post against `seen_posts`. Global `content_hash` query matches The Grocer's row. **George Nott's post is dropped as duplicate.** |

---

## Root Cause Analysis

### 1. Global (Unscoped) Content Hash Query

In [`src/store.py`](file:///home/tsgeek73/Desktop/Projects/linkedin-watcher/src/store.py), post deduplication is handled by `_is_duplicate_in()`:

```python
def _is_duplicate_in(self, table: str, post: Post) -> bool:
    with self._connect() as conn:
        if conn.execute(f"SELECT 1 FROM {table} WHERE post_id = ?", (post.post_id,)).fetchone():
            return True
        cutoff = (datetime.now(timezone.utc) - CONTENT_HASH_DEDUPE_WINDOW).isoformat()
        row = conn.execute(
            f"SELECT 1 FROM {table} WHERE content_hash = ? AND first_seen_at >= ?",
            (post.content_hash, cutoff),
        ).fetchone()
        return row is not None
```

- While `post_id` matching checks the exact LinkedIn activity ID, `content_hash` was designed as a fallback to detect regenerated RSSHub feed GUIDs for the *same account*.
- However, the SQL query:
  ```sql
  SELECT 1 FROM seen_posts WHERE content_hash = ? AND first_seen_at >= ?
  ```
  **does not filter by `account_slug`**.
- It treats matching content as a duplicate across **all accounts** in the database.

### 2. Interaction with `COOLDOWN_SUPPRESSED`

When an account is in cooldown:
- The watcher records the post in `seen_posts` with `action = 'COOLDOWN_SUPPRESSED'`.
- Even though **no comment was drafted and no notification card was generated**, that suppressed row holds the `content_hash`.
- When an employee / personal profile posts the same text, it collides with the company's suppressed row and is discarded.

---

## Impact

1. **Company vs. Employee Conflicts:** Company pages frequently repost their leadership/editors' content, and vice versa. Whichever is polled second is blocked.
2. **Comment Opportunity Loss:** If the first account happens to be in cooldown or skipped, neither account receives an AI comment draft or Slack card.
3. **Silent Failure:** `is_duplicate()` silently executes `continue` without logging a warning, making it look as though the profile was never polled or had no posts.

---

## Proposed Fix

Scope `content_hash` deduplication to the target `account_slug` in [`src/store.py`](file:///home/tsgeek73/Desktop/Projects/linkedin-watcher/src/store.py):

```python
# Before
row = conn.execute(
    f"SELECT 1 FROM {table} WHERE content_hash = ? AND first_seen_at >= ?",
    (post.content_hash, cutoff),
).fetchone()

# After
row = conn.execute(
    f"SELECT 1 FROM {table} WHERE account_slug = ? AND content_hash = ? AND first_seen_at >= ?",
    (post.account_slug, post.content_hash, cutoff),
).fetchone()
```

### Result after Fix:
- **The Grocer** repost will deduplicate against previous **The Grocer** posts.
- **George Nott** original post will deduplicate against previous **George Nott** posts.
- Personal profiles and company pages operate completely independently.

---

## Immediate Server Command

To release George Nott's post from the blocking content hash on the database:

```bash
python3 -c "import sqlite3; conn = sqlite3.connect('data/watcher.db'); cur = conn.execute(\"DELETE FROM seen_posts WHERE content_hash = 'babfb3043749b8f5e8a890ff531e7897a60bfebe715b4c8165481717793278f9'\"); conn.commit(); print(f'Removed {cur.rowcount} row(s). George Nott is cleared.')"
```

