# Rate Limiting & Retry Handling

## Goal

1. Add comma-separated multi-key support for `GEMINI_API_KEY` and `GROQ_API_KEY` so the app rotates to the next key on 429 instead of failing outright.
2. Replace the hand-rolled retry loops in `GeminiDrafter` and `GroqDrafter` with proper exponential backoff + jitter + `Retry-After` header support.
3. Make Apify retry a 429 with backoff **before** burning the next token in the failover chain.
4. Fix a latent timezone bug in Apify's `published_at` parsing.
5. Make retry budgets and timeouts configurable via `.env`.

---

## Steps

### 1. `src/resilience.py` — add `retry_with_backoff`
- New function: full-jitter exponential backoff (`sleep = uniform(0, min(max_delay, base_delay * 2^attempt))`)
- Params: `max_retries`, `base_delay`, `max_delay`, `is_retryable`, `get_retry_after`, injectable `_sleep` for tests
- Non-retryable errors (e.g. 401) escape immediately — no sleep, no retry
- Honours `Retry-After` when provided, capped at `max_delay`
- Logs a WARNING per retry with: label, attempt count, sleep duration, exception
- New `RetryExhaustedError` raised when all attempts are spent (chained to last real exception)

### 2. `src/sources/apify_profile.py` — per-token retry before failover
- Wrap `_fetch_with_token` call in `retry_with_backoff` inside `_fetch_chunk`
- `ApifyRateLimitedError` gains `retry_after: float | None` attribute (parsed from `Retry-After` header)
- Fatal errors (401, 402) skip retries — fail straight to next token
- Split `except httpx.HTTPError` into `TimeoutException` + generic `HTTPError` for clearer messages
- Fix `published_at`: naive datetime from `fromisoformat` gets `.replace(tzinfo=timezone.utc)`
- 5xx now explicitly raises `ApifyRequestError` (previously fell through the `>= 400` catch-all)
- New constructor param `max_retries: int = 3`

### 3. `src/drafter.py` — multi-key + backoff
- `build_drafter` splits `GEMINI_API_KEY` / `GROQ_API_KEY` on commas → one `GeminiDrafter` / `GroqDrafter` per key → all registered as backends in `FailoverDrafter`
- Replace hand-rolled loops in `GeminiDrafter._call` and `GroqDrafter._call` with `retry_with_backoff`
- `ProviderRateLimitedError` and `ProviderUnavailableError` are retryable; `ProviderAuthError` and `ProviderRequestError` are not
- Groq `Retry-After` header parsed and passed through

### 4. `src/config.py` — new settings

| Env var | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | — | Now comma-separated |
| `GROQ_API_KEY` | — | Now comma-separated |
| `AI_MAX_RETRIES` | `3` | Per-key retry budget |
| `AI_REQUEST_TIMEOUT` | `180.0` | Seconds, both providers |
| `APIFY_MAX_RETRIES` | `3` | Per-token retry budget |
| `APIFY_REQUEST_TIMEOUT` | `180.0` | Seconds |

### 5. `.env.example` — document new vars

---

## Testing

**`tests/test_resilience.py`**
- Returns on first success, no extra calls
- Retries up to `max_retries`, then raises `RetryExhaustedError`
- Non-retryable error escapes immediately (zero sleeps)
- `Retry-After` value used as sleep floor
- `Retry-After` capped at `max_delay`
- Jitter sleep always `<= cap`
- WARNING logged per retry
- `_sleep` injectable → tests run in zero real time

**`tests/test_apify_profile_source.py`**
- 429 retries up to `max_retries` before raising
- `Retry-After` header parsed and forwarded to backoff
- After retries exhausted, failover to next token
- 401/402 skip retries, fail fast to next token
- Timeout raises `ApifyRequestError`
- Naive `published_at` gets `tzinfo=UTC`
- 5xx raises `ApifyRequestError`

**`tests/test_drafter.py`**
- Multiple Gemini keys: primary first, failover to secondary on exhausted 429
- Multiple Groq keys: same
- Groq `Retry-After` header passed to backoff
- 401 does not retry, fails fast to next key
- `AI_MAX_RETRIES=0` → single attempt, no retries
- Cross-provider failover still works when all keys for primary are exhausted
