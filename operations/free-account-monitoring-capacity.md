# LinkedIn Posts Monitoring, Free-Account Capacity

---

## Section 1: Research Statement

* **Goal:** find how many free Apify accounts are needed to monitor LinkedIn profiles for new posts, then draft a comment (Groq or Gemini) and alert Slack.
* **Plan Scope:** free plans only. Total price is **$0**.
* **Two Scenarios Compared:**
  * **Scenario A (old):** check every profile every 30 minutes, no cooldown.
  * **Scenario 2 (new):** check every 60 minutes, skip profiles in a 7-day cooldown.
* **Who Is Monitored (Approach):**

| Approach | Plain Name | Base Profiles | Maximum Profiles |
| :--- | :--- | :--- | :--- |
| A | UK/US Cohort | 78 | 120 |
| B | All-Region Cohort (includes UK/US) | 1,048 | 1,200 |

* **How Deep Is the Data (Option):**

| Option | Plain Name | What One Check Returns | Items Billed per Check |
| :--- | :--- | :--- | :--- |
| 1 | Summary Mode (Posts + Summary) | Post text plus like, comment and share counts | 1 |
| 2 | Light Comment Mode (Posts + 5 Comments) | Summary plus about 5 comments | 5 |
| 3 | Deep Comment Mode (Posts + 11 Comments) | Summary plus about 11 comments | 11 |

* **Assumptions:** a month is 30 days. "Safe side" means Free Accounts x 1.10, rounded up.
* **Cautions:**
  * Using many free accounts to extend credit may violate Apify's terms. Verify before relying on it.
  * Earlier documents disagree on whether the Free Plan supports scheduled runs and webhooks. Confirm in the Apify console.
  * Actors with per-run caps (for example `anchor`: 5 URLs per run, 10 runs per month) cannot support a 30-minute or hourly schedule.

---

## Section 2: Free Plan, References and Credit Capacity

**References:** Apify Free Plan overview, the Master Strategy & Cost document, and the free-account capacity notes (Doc 3).

| Item | Free Plan Value |
| :--- | :--- |
| Monthly fee | $0, no credit card |
| Monthly credit | $5.00 per account, resets monthly, no rollover |
| Compute rate | $0.20 per Compute Unit (1 GB RAM for 1 hour) |
| RAM | 16 GB total |
| Concurrent runs | 5 |
| Posts rate | $2.00 per 1,000 items |
| Store Actor discounts | None |

### Credit Capacity per Free Account

| Option | Plain Name | Checks per Account per Month |
| :--- | :--- | :--- |
| 1 | Summary Mode | 2,500 |
| 2 | Light Comment Mode | 500 |
| 3 | Deep Comment Mode | 227 |

---

## Section 3: Scenario A (30-Min Poll, No Cooldown)

### Flow

```text
Every 30 min -> send ALL profiles to Apify (one batch)
             -> new posts?  YES -> Groq/Gemini drafts comment -> Slack alert
                            NO  -> wait 30 min
```

### Formula

```text
Checks per Profile per Month = 48 x 30 = 1,440
Checks                       = Profiles x 1,440
Cost                         = Checks x Items per Check / 1000 x $2.00
Free Accounts                = ceil(Cost / $5.00)
Safe side                    = ceil(Free Accounts x 1.10)

Example (B, 1,200, Option 1):
1,200 x 1,440 = 1,728,000 checks -> $3,456.00 -> 692 accounts -> Safe side 762
```

### Approach A: UK/US Cohort

| Option | Cost (78) | Accounts (78) | Safe side (78) | Cost (120) | Accounts (120) | Safe side (120) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 Summary | $224.64 | 45 | 50 | $345.60 | **70** | 77 |
| 2 Light Comment | $1,123.20 | 225 | 248 | $1,728.00 | **346** | 381 |
| 3 Deep Comment | $2,471.04 | 495 | 545 | $3,801.60 | **761** | 838 |

### Approach B: All-Region Cohort

| Option | Cost (1,048) | Accounts (1,048) | Safe side (1,048) | Cost (1,200) | Accounts (1,200) | Safe side (1,200) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 Summary | $3,018.24 | 604 | 665 | $3,456.00 | **692** | 762 |
| 2 Light Comment | $15,091.20 | 3,019 | 3,321 | $17,280.00 | **3,456** | 3,802 |
| 3 Deep Comment | $33,200.64 | 6,641 | 7,306 | $38,016.00 | **7,604** | 8,365 |

* Approach B grows quickly because every profile is checked 1,440 times a month. Options 2 and 3 are not practical for Approach B.

---

## Section 4: Scenario 2 (60-Min Poll + 7-Day Cooldown)

### Flow

```mermaid
flowchart TD
    Start["Scheduler triggers every 60 min<br/>(PROFILE_POLL_INTERVAL_MIN)"] --> CheckCooldown{"Check config/profiles.yml:<br/>Is profile in 7-day cooldown?"}

    CheckCooldown -- "YES (Commented in last 7 days)" --> SkipFetch["🚫 Exclude from Apify batch<br/>(Zero API cost, No Slack spam)"]
    CheckCooldown -- "NO (Eligible to comment)" --> Include["✅ Include in fetch list"]

    Include --> AnyEligible{"Any eligible profiles<br/>left to check?"}
    AnyEligible -- "NO (All in cooldown)" --> ExitEarly["🛑 Exit Cycle immediately<br/>(0 Apify API calls made)"]
    AnyEligible -- "YES" --> ApifyCall["⚡ Call Apify API<br/>(ONLY with non-cooldown profiles)"]

    ApifyCall --> HasPosts{"Any new posts?"}
    HasPosts -- "NO" --> Done["Done until next hour"]
    HasPosts -- "YES" --> LLM["Groq / Gemini Drafts Comment"]
    LLM --> Slack["Deliver Alert to Slack Card"]
    Slack --> EnterCooldown["Author enters 7-Day Cooldown<br/>(Excluded from Apify for next 7 days)"]
```

### What Is a Cooldown Event?

* One **cooldown event (k)** = you comment on one profile's post. That profile is then skipped for 7 days.
* **Maximum is 5 per profile per month** (days 1, 8, 15, 22, 29). A 6th would need day 36, so 6, 7 or 8 cannot happen.
* **At k = 5**, cooldowns total 35 days, which covers the whole month. Only the detection checks (5) are billed.

| Cooldown Events (k) | Cooldown Days | Days Still Checked | Checks per Profile per Month (60-min) |
| :--- | :--- | :--- | :--- |
| 0 | 0 | 30 | 720 |
| 1 | 7 | 23 | 552 |
| 2 | 14 | 16 | 384 |
| 3 | 21 | 9 | 216 |
| 4 | 28 | 2 | 48 |
| 5 | 35 (covers the whole month) | 0 | 5 (one detection check per event) |

### Formula

```text
Days Still Checked   = max(0, 30 - 7 x k)
Checks per Profile   = max(k, Days Still Checked x 24)
Checks               = Profiles x Checks per Profile
Cost                 = Checks x Items per Check / 1000 x $2.00
Free Accounts        = ceil(Cost / $5.00)
Safe side            = ceil(Free Accounts x 1.10)

Example (A, 120, Option 1, k = 2):
120 x 384 = 46,080 checks -> $92.16 -> 19 accounts -> Safe side 21
```

### Central Table: Options 1, 2 and 3 (Accounts / Safe side)

| Cohort | Option | Scenario A (30-min) | k = 0 | k = 1 | k = 2 | k = 3 | k = 4 | k = 5 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| A (78) | 1 Summary | 45 / 50 | 23 / 26 | 18 / 20 | 12 / 14 | 7 / 8 | 2 / 3 | 1 / 2 |
| A (120) | 1 Summary | 70 / 77 | 35 / 39 | 27 / 30 | 19 / 21 | 11 / 13 | 3 / 4 | 1 / 2 |
| A (120) | 2 Light Comment | 346 / 381 | 173 / 191 | 133 / 147 | 93 / 103 | 52 / 58 | 12 / 14 | 2 / 3 |
| A (120) | 3 Deep Comment | 761 / 838 | 381 / 420 | 292 / 322 | 203 / 224 | 115 / 127 | 26 / 29 | 3 / 4 |
| B (1,048) | 1 Summary | 604 / 665 | 302 / 333 | 232 / 256 | 161 / 178 | 91 / 101 | 21 / 24 | 3 / 4 |
| B (1,200) | 1 Summary | 692 / 762 | 346 / 381 | 265 / 292 | 185 / 204 | 104 / 115 | 24 / 27 | 3 / 4 |
| B (1,200) | 2 Light Comment | 3,456 / 3,802 | 1,728 / 1,901 | 1,325 / 1,458 | 922 / 1,015 | 519 / 571 | 116 / 128 | 12 / 14 |
| B (1,200) | 3 Deep Comment | 7,604 / 8,365 | 3,802 / 4,183 | 2,915 / 3,207 | 2,028 / 2,231 | 1,141 / 1,256 | 254 / 280 | 27 / 30 |

* **k = 0** is the guaranteed ceiling: no profile is commented on, so nothing is skipped. Higher k are savings that only happen if profiles post.
* If you keep a 30-minute poll with cooldown, roughly double every Scenario 2 check count.

---

## Section 5: API Call Approach

* **Billing is per profile checked.** Batching changes the number of Apify runs, not the number of accounts.
* **UK/US Cohort Batch (Approach A):** one run per cycle with up to 120 profiles.
* **All-Region Batch (Approach B):** one run per cycle with up to 1,200 profiles, UK/US included.

| Method | Profiles per Call | Runs per Month, Scenario A (48/day) | Runs per Month, Scenario 2 (24/day, k = 0) |
| :--- | :--- | :--- | :--- |
| UK/US cohort batch (A) | 120 | 1,440 | 720 |
| All-region batch (B) | 1,200 | 1,440 | 720 |
| One call per profile (B) | 1 | 1,728,000 | 864,000 |

* **Best method:** one batched call per cycle. It stays under the Free Plan limit of 5 concurrent runs and avoids per-run start costs.

---

## Section 6: Final Recommendation

| Item | Scenario A (Old) | Scenario 2 (New, Recommended) |
| :--- | :--- | :--- |
| Poll interval | 30 min | 60 min + 7-day cooldown |
| Option | 1 Summary | 1 Summary |
| Approach A (120): accounts / Safe side | 70 / 77 | **35 / 39** |
| Approach B (1,200): accounts / Safe side | 692 / 762 | **346 / 381** |
| Apify runs per month (batched) | 1,440 | 720 |
| Price | $0 | $0 |

* **Best fit:** Scenario 2 with Option 1 (Summary Mode) and one batched call per cycle. It halves the accounts of Scenario A.
* **Provision at k = 0:** 39 accounts for Approach A and 381 for Approach B. This holds even if no profile ever enters cooldown.
* **Expected savings:** at k = 2, Approach A needs 19 / 21 and B needs 185 / 204. At k = 3, A needs 11 / 13 and B needs 104 / 115.
* **Options 2 and 3:** use them only for the small UK/US cohort (A at k = 0: 173 / 191 and 381 / 420). For Approach B they need thousands of accounts.
* **Next step:** record real cooldown counts for one month, then shrink the account pool.

---

## Section 7: Data Coverage

* **Posts:** body text, timestamps, media URLs, document links, article attachments.
* **Engagement Totals:** likes, comments, shares, reaction types.
* **Comment Details (Options 2 and 3):** author names, profiles, comment text.

---

## Section 8: Excluded Private Metrics

* Post impressions and reach.
* Direct messages and inbox exchanges.
* Conversations started.
* Profile and page visitor logs.