# Documentation Index

Canonical index of repository documentation (`docs/`). Checked mechanically by [scripts/check_harness.py](../scripts/check_harness.py).

| Document | Category | Status | Purpose |
|---|---|---|---|
| [docs/operations/server-debugging.md](operations/server-debugging.md) | Operations | Verified | How to pull logs & DB snapshots via `scripts/server.sh`, log taxonomy, LLM failure signatures, and all threshold values |
| [docs/database-schema.md](database-schema.md) | Data / Schema | Verified | Every SQLite table in `data/watcher.db` (all 16 tables), columns, pipeline ownership, and troubleshooting SQL queries |
| [docs/design-docs/core-beliefs.md](design-docs/core-beliefs.md) | Design | Verified | Agent-first operating principles, Golden Principles, and code/test invariants |
| [docs/design-docs/index.md](design-docs/index.md) | Design | Verified | Catalog of design documents and incident postmortems |
| [docs/exec-plans/tech-debt-tracker.md](exec-plans/tech-debt-tracker.md) | Plans | Active | Known technical debt, entropy cleanup items, and harness improvements |
| [docs/exec-plans/active/comment-quality-and-priority-hardening.md](exec-plans/active/comment-quality-and-priority-hardening.md) | Plans | Active | P0–P2 plan for leak prevention (`SUGGESTED_PROFILE:`), humanizing comments, and deterministic priority |
| [docs/cross_account_dedupe_issue.md](cross_account_dedupe_issue.md) | Incident / Design | Verified | Nov 24, 2026 root-cause analysis of cross-account `content_hash` collision |
| [docs/trending_topics_weekly_plan.md](trending_topics_weekly_plan.md) | Feature Spec | Active | Weekly trending topics discovery & daily post reminder design |

