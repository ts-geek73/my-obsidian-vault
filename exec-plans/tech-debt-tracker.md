# Technical Debt & Harness Improvements Tracker

Tracked items for continuous cleanup ("garbage collection") so architectural drift and documentation rot are resolved in small increments.

| Area | Item | Status | Notes |
|---|---|---|---|
| **Harness / Docs** | Keep `AGENTS.md` <= 130 lines and all 16 `src/store.py` tables documented in `docs/database-schema.md` | Enforced | Checked mechanically by `.venv/bin/python -m scripts.check_harness` |
| **Config / Logging** | Align `check_llm_providers.py` inline validator with `src/drafter.validate_comment` (13 banned phrases, em-dash, trailing bare-number check) | Open | `scripts/check_llm_providers.py` currently uses a minimal inline subset |
| **Config Defaults** | Reconcile `Settings.company_max_tokens` (`500`) / `profile_max_tokens` (`600`) with `src/drafter.py` defaults (`220` / `160`) and `.env.example` (`250` / `160`) | Open | Documented in `docs/operations/server-debugging.md` |
| **Scripts** | Update `scripts/check_health.py` and `scripts/check_alerts.py` if invoked standalone (`check_health` requires `settings` arg) | Open | `scripts/check_alerts.py` calls `check_health(store)` without `settings` |

