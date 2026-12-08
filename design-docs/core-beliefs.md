# Core Beliefs & Golden Principles

These principles translate the project's engineering rules (`.agents/plugins/python-developer/rules/code-quality.md`) and OpenAI's Harness Engineering practices into mechanically enforceable repository invariants.

## 1. Repository Knowledge Is the System of Record
- Any architecture rule, production debugging workflow, log signature, threshold, or DB table purpose that an agent needs must live in versioned markdown under `AGENTS.md`, `ARCHITECTURE.md`, or `docs/`—not only in chat history or external docs.
- `AGENTS.md` stays a concise map (~100 lines) with progressive disclosure into `docs/`.

## 2. Isolate Pipelines & Protect Human Attention
- **Never share state tables across independent pipelines (`DB-5`):** Trade/profile monitoring (`seen_posts`, `feed_health`) is strictly isolated from internal pages (`internal_seen_posts`, `internal_feed_health`) and weekly metrics (`weekly_digest_health`).
- **Detection must never fail because of drafting (`LLM-4`):** `safe_draft()` catches hard failures and returns `FAILURE_TEXT = "_(drafting failed — comment manually)_"`; `run_cycle()` catches per-account errors, logs with `logger.exception()`, updates health tables, and continues (`NET-7`).
- **Interactive Slack controls are forbidden on incoming webhooks (`TXT-6`):** Incoming-webhook modules (`src/notifier.py`, `src/weekly_digest.py`, `src/trending_topics.py`, `src/scheduler.py`, `src/profiles.py`, `src/internal_pages.py`) have no interactive server; never emit `"type": "button"` or `"type": "actions"`—use `<url|text>` mrkdwn links instead. (Interactive components are isolated strictly to the Slack Bolt Socket Mode bot in `src/plan_bot.py` and `src/daily_post.py`.)

## 3. Enforce Invariants Mechanically
- **Types (`PY-1..6`):** Every `.py` file starts with `from __future__ import annotations`. Use PEP 604 unions (`T | None`), built-in generics (`list[T]`, `dict[K, V]`, `tuple[T, ...]`), `@dataclass(frozen=True)`, `Literal`, and `Protocol`. Never import `typing.Optional` or `typing.Union`.
- **SQLite Safety (`DB-1..3`):** Every connection enables `PRAGMA journal_mode=WAL` and `PRAGMA busy_timeout=10000`. Pass values only via `?` parameters. Schema migrations are additive-only (`CREATE TABLE IF NOT EXISTS` + `_migrate_columns`).
- **Validation at Boundaries (`LLM-1..3`):** Never trust raw LLM output—run `validate_comment()` and retry up to `MAX_RETRIES = 2` with explicit violation feedback.
- **Resilience (`NET-4`, `NET-5`):** Reuse `call_with_failover()` from `src/resilience.py` for multi-token/multi-provider failover. Never log raw secrets (`token[0]`, `…last4` only).

## 4. Safe Investigation & Continuous Garbage Collection
- Read production logs and DBs only through [`scripts/server.sh`](../../scripts/server.sh) snapshots (`?mode=ro`).
- Tests run fast and offline (`pytest`, in-memory SQLite or `tmp_path`, mocked HTTP/LLM clients, patched `time.sleep`).
- Run `.venv/bin/python -m scripts.check_harness` to catch doc drift, broken cross-links, undocumented SQLite tables, or Python typing rule regressions before merging.
