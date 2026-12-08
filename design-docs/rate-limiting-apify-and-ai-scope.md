# Rate Limiting & Retry Handling

**Scope:** AI provider 429 handling + Apify request management  
**Status:** Ready for implementation

---

## Background

Two independent but related problems:

1. **AI providers (Gemini / Groq)** hit 429 Too Many Requests during high-activity cycles. The current retry loop uses a fixed linear backoff (`2.0 * attempt`) with no jitter, doesn't read `Retry-After` headers, and doesn't support rotating across multiple API keys for the same provider.

2. **Apify** raises `ApifyRateLimitedError` on 429 immediately — it skips per-token retries entirely and falls straight to the next token in the failover chain, burning backup tokens on transient bursts instead of waiting.

---

## Apify's Documented Limits

From [docs.apify.com/api/v2](https://docs.apify.com/api/v2):

| Limit | Value |
|---|---|
| Global (per user) | 250,000 req / min |
| `run-sync-get-dataset-items` | 400 req / sec per resource |
| Default per-resource | 60 req / sec |
| 429 response body | `{ "error": { "type": "rate-limit-exceeded", ... } }` |
| Rate limit headers | `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` |
| Retry hint | `Retry-After` (integer, seconds) — present on 429 |

These are per-user, not per-token, so rotating tokens across the **same** Apify account doesn't help a true rate-limit hit — but it does help for 401/402 (wrong key, out of budget).

---

## What Changes

### 1. New shared primitive in `src/resilience.py`

Add `retry_with_backoff()` — a single reusable function that both the AI and Apify integrations use. No more duplicated retry loops.

**Behaviour:**
- Full-jitter exponential backoff: `sleep = uniform(0, min(max_delay, base_delay * 2^attempt))`
- Reads `Retry-After` from exceptions when a caller provides a `get_retry_after` callback; caps it at `max_delay` so a misbehaving server can't stall us
- `is_retryable` predicate to escape immediately on non-transient errors (401, 402) without burning retry budget
- All retry events logged at WARNING with: label, attempt count, sleep duration, exception — visible in monitoring without being noisy on healthy cycles
- Injectable `_sleep` param so tests run without real waits

**Signature:**
```python
def retry_with_backoff(
    fn: Callable[[], T],
    *,
    label: str,
    max_retries: int = 3,
    base_delay: float = 1.0,
    max_delay: float = 60.0,
    is_retryable: Callable[[Exception], bool] | None = None,
    get_retry_after: Callable[[Exception], float | None] | None = None,
    _sleep: Callable[[float], None] = time.sleep,
) -> T: ...
```

Raises `RetryExhaustedError` (new, chained to last real exception) once all attempts are spent.

---

### 2. Apify — `src/sources/apify_profile.py`

**Current flow on 429:**
```
_fetch_with_token → raises ApifyRateLimitedError → call_with_failover → try next token
```

**New flow on 429:**
```
_fetch_with_token → raises ApifyRateLimitedError
  → retry_with_backoff (up to 3 retries, honours Retry-After)
  → only if all retries exhausted → call_with_failover → try next token
```

**Other changes:**
- `ApifyRateLimitedError` gains a `retry_after: float | None` attribute (parsed from the response header — integer seconds only, Apify's documented format)
- Separate the existing `except httpx.HTTPError` into `TimeoutException` (clearer error message) + generic `HTTPError`
- Fix the `published_at` timezone bug: `datetime.fromisoformat` on a naive string now gets `.replace(tzinfo=timezone.utc)` so comparisons with `datetime.now(timezone.utc)` never raise `TypeError`
- New constructor param `max_retries: int = 3` (maps to `APIFY_MAX_RETRIES` env var)
- 5xx responses now raise `ApifyRequestError` explicitly (previously caught by the `>= 400` fallthrough)

**Configurable via `.env`:**

| Variable | Default | Purpose |
|---|---|---|
| `APIFY_MAX_RETRIES` | `3` | Per-token retry budget before token failover |
| `APIFY_REQUEST_TIMEOUT` | `180` | HTTP timeout in seconds for actor runs |

---

### 3. AI providers — `src/drafter.py`

#### Multi-key rotation (new)

Both `GEMINI_API_KEY` and `GROQ_API_KEY` now accept comma-separated values:

```bash
GEMINI_API_KEY=key-primary,key-secondary
GROQ_API_KEY=key-a,key-b,key-c
```

`build_drafter` splits these and creates one `GeminiDrafter` / `GroqDrafter` per key. Each key becomes its own backend in `FailoverDrafter` — the same failover logic that already works for cross-provider rotation now handles per-key rotation within a provider too. No new failover code required.

Key order within a provider: primary key tried first every cycle (index 0), not sticky, so a recovered primary is used again immediately.

#### Retry loop replacement

Both `GeminiDrafter._call` and `GroqDrafter._call` currently contain hand-rolled retry loops. These are replaced with `retry_with_backoff`:

- `is_retryable`: allows `ProviderRateLimitedError` and `ProviderUnavailableError`; blocks `ProviderAuthError` and `ProviderRequestError` (don't retry bad keys or malformed requests)
- `get_retry_after`: reads `exc.retry_after` if present (Groq sends `Retry-After` on 429; Gemini does not)
- Default `max_retries=3`, `base_delay=1.0s`, `max_delay=60.0s`

**Configurable via `.env`:**

| Variable | Default | Purpose |
|---|---|---|
| `AI_MAX_RETRIES` | `3` | Retry budget per key before key/provider failover |
| `AI_REQUEST_TIMEOUT` | `180` | Seconds; applies to both Gemini and Groq calls |

---

### 4. Config — `src/config.py`

New fields added to `Settings`:

| Field | Env var | Default | Type |
|---|---|---|---|
| `gemini_api_keys` | `GEMINI_API_KEY` (comma-separated) | — | `list[str]` |
| `groq_api_keys` | `GROQ_API_KEY` (comma-separated) | — | `list[str]` |
| `ai_max_retries` | `AI_MAX_RETRIES` | `3` | `int` |
| `ai_request_timeout` | `AI_REQUEST_TIMEOUT` | `180.0` | `float` |
| `apify_max_retries` | `APIFY_MAX_RETRIES` | `3` | `int` |
| `apify_request_timeout` | `APIFY_REQUEST_TIMEOUT` | `180.0` | `float` |

Single-key values (`GEMINI_API_KEY=abc`) still work unchanged — split produces a one-element list.

Validation: at least one key must be present for the active provider (existing rule, no change).

---

## Files Touched

| File | Change |
|---|---|
| `src/resilience.py` | Add `retry_with_backoff`, `RetryExhaustedError` |
| `src/sources/apify_profile.py` | Use `retry_with_backoff`, add `retry_after` attr, fix timezone bug, add `max_retries` param |
| `src/drafter.py` | Replace hand-rolled loops with `retry_with_backoff`, accept multi-key lists |
| `src/config.py` | New settings fields for multi-key and retry tuning |
| `tests/test_resilience.py` | New tests for `retry_with_backoff` |
| `tests/test_apify_profile_source.py` | New tests for 429 retry, Retry-After, backoff, timeout |
| `tests/test_drafter.py` | New tests for multi-key rotation, rate-limit retry, Retry-After |
| `.env.example` | Document new optional env vars |

No changes to scheduler, store, notifier, health, or any config YAML files.

---

## Tests Required

### `test_resilience.py`
- Retries up to `max_retries` times, then raises `RetryExhaustedError`
- Returns immediately on first success without extra attempts
- Non-retryable exception escapes immediately (no sleep, no retry)
- `Retry-After` value is used as the sleep floor when provided
- `Retry-After` value is capped at `max_delay`
- Sleep durations use full-jitter (always `<= cap`)
- Logs a WARNING for each retry attempt
- `_sleep` is injectable so tests run in zero real time

### `test_apify_profile_source.py`
- 429 on first attempt → retries up to `max_retries` before raising
- `Retry-After` header is parsed and passed to `retry_with_backoff`
- After per-token retries exhausted, failover to next token
- Fatal errors (401, 402) don't use retry budget — fail fast to next token
- Timeout raises `ApifyRequestError` (not the generic `HTTPError` path)
- Naive `published_at` datetime gets `tzinfo=UTC`
- 5xx raises `ApifyRequestError` (regression: previously fell through to `>= 400`)

### `test_drafter.py`
- Multiple Gemini keys: primary used first; failover to secondary on 429-exhausted
- Multiple Groq keys: same rotation pattern
- `Retry-After` from Groq 429 response is passed to backoff
- Auth error (401) does not retry — fails fast to next key
- `AI_MAX_RETRIES=0` disables retries (single attempt only)
- Cross-provider failover still works when all keys for primary provider are exhausted

---

## What This Does NOT Change

- The daily dead-man switch (`src/health.py`) — no changes needed; it already covers persistent fetch failures
- The edge-triggered Slack alert for fatal Apify errors (`src/profiles.py`) — still fires correctly, `RetryExhaustedError` unwrapping preserves the original `ApifyRateLimitedError` / `ApifyRequestError` type
- Concurrency model — the app is single-threaded (APScheduler `BlockingScheduler`), so no concurrent-request limiting is needed at this scale; the polling interval itself is the throttle
- Cost model — retry-before-failover means fewer unnecessary Apify token switches; no change to billing semantics
