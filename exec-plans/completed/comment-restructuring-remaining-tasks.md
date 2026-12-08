# GrowSights LinkedIn Watcher — Remaining Tasks & Execution Guide

This document tracks all remaining tasks from [GrowSights_LinkedIn_Comment_Restructuring.md](file:///home/tsgeek73/Desktop/Projects/linkedin-watcher/AI%20Agent/GrowSights_LinkedIn_Comment_Restructuring.md), explains what needs to be done, and provides step-by-step instructions on how to execute them.

---

## 1. Process & Clean the Master ICP Spreadsheet (Section 6)

### What is Remaining:
The raw contact sheet is saved at:
[`AI Agent/Daily Likes n comments - Sheet1.csv`](file:///home/tsgeek73/Desktop/Projects/linkedin-watcher/AI%20Agent/Daily%20Likes%20n%20comments%20-%20Sheet1.csv) (1,028 rows).

Currently:
- [`config/profiles.yml`](file:///home/tsgeek73/Desktop/Projects/linkedin-watcher/config/profiles.yml) only contains an initial list of 15 personal profiles.
- [`config/accounts.yml`](file:///home/tsgeek73/Desktop/Projects/linkedin-watcher/config/accounts.yml) contains company page accounts.
- The 1,028 contacts in the CSV have not yet been deduplicated, scored into Tiers (A / B / C), or imported into the config files.

---

### How to Fix / Execute:

#### Step 1: Clean & Deduplicate
1. Filter the CSV for UK/US FMCG and consumer brand accounts.
2. Deduplicate people and companies by their LinkedIn URL or public identifier (e.g. `nick-hird`).
3. Discard Tier C profiles (e.g., store assistants, internal operational staff, dormant accounts).

#### Step 2: Assign ICP Tiers
* **Tier A (Top Priority):** Founders, CEOs, Heads of Grocery, Category Buyers at target FMCG brands (e.g., *DASH Water*, *Bio&Me*, *Tesco*, *Waitrose*).
* **Tier B (Secondary Priority):** Relevant industry roles, but less frequent posters or mid-level managers.
* **Tier C (Skip / Omit):** Do not add to the config files to save Apify scraping costs and avoid irrelevant alerts.

#### Step 3: Populate the Config Files

##### A. Personal Profiles (`config/profiles.yml`)
Add the cleaned individual profiles to [`config/profiles.yml`](file:///home/tsgeek73/Desktop/Projects/linkedin-watcher/config/profiles.yml).

Format:
```yaml
profiles:
  - slug: lukeoconnor1995              # Exact public identifier after /in/
    url: https://www.linkedin.com/in/lukeoconnor1995/
    display_name: Luke O'Connor
    company_name: DASH Water
    icp_tier: A
    active: true
    voice: Vitrag                      # OPTIONAL: 'Vitrag', 'Riddhi', or omit/null so LLM decides

  - slug: sarah-sturgeon-595b7b38
    url: https://www.linkedin.com/in/sarah-sturgeon-595b7b38/
    display_name: Sarah Sturgeon
    company_name: Tesco
    icp_tier: A
    active: true
    # voice omitted -> LLM will dynamically choose between Riddhi or Vitrag based on post topic
```

> **Note on Voice parameter:**
> - If `voice: Vitrag` or `voice: Riddhi` is specified, the system prompt strictly forces that profile's tone.
> - If `voice` is omitted or null, the LLM evaluates the post topic and selects the most relevant persona.

##### B. Company Pages (`config/accounts.yml`)
Add brand company pages to [`config/accounts.yml`](file:///home/tsgeek73/Desktop/Projects/linkedin-watcher/config/accounts.yml).

Format:
```yaml
accounts:
  - slug: dash-water
    url: https://www.linkedin.com/company/dash-water/
    type: company
    tier: a
    icp_tier: A
    display_name: DASH Water
    active: true
```

#### Step 4: Verify Unique Slugs
Ensure no slug appears in both `accounts.yml` and `profiles.yml` (rule `CFG-4`):
```bash
.venv/bin/pytest tests/test_main.py -k test_check_no_slug_collisions
```

---

## 2. Seed the Newly Added Profiles

### What is Remaining:
Whenever new profiles are added to [`config/profiles.yml`](file:///home/tsgeek73/Desktop/Projects/linkedin-watcher/config/profiles.yml), their existing posts must be seeded into the database so the bot does not treat their entire historical feed as "new" and send dozens of alerts to Slack at once.

---

### How to Fix / Execute:

1. Ensure your `.env` contains a valid Apify API token:
   ```bash
   APIFY_TOKEN=apify_api_...
   PROFILE_MONITORING_ENABLED=true
   ```

2. Run the one-time profile seeding script:
   ```bash
   .venv/bin/python -m src.main --seed-profiles
   ```

3. **Expected Result:**
   - The script calls Apify once in a batch.
   - It inserts historical posts into SQLite (`seen_posts`) with `notified = 0` and `action = 'SEEDED'`.
   - Zero Slack alerts are sent.
   - Future polling cycles will only alert on genuinely new posts published after seeding.

---

## 3. Operational Outcome Tracking & Review Cadence (Sections 7 & 8)

### What is Remaining:
Section 8 mandates reviewing commenting outcomes at **2 weeks** and **4 weeks** to compare impressions, replies, and conversations started.

Because LinkedIn does not provide automated engagement webhooks for personal profile comments, engagement data must be logged and reviewed via the built-in CLI scripts.

---

### How to Fix / Execute:

#### Step 1: Log Comment Outcomes
When a team member posts an approved comment onto LinkedIn, record the post's performance after a few days:

```bash
# Example: log metrics for post_id urn:li:activity:725123456789
.venv/bin/python -m scripts.log_outcome "urn:li:activity:725123456789" \
  --impressions 450 \
  --reactions 12 \
  --replies 3 \
  --conversations 1
```

* `--impressions`: Number of views the post/comment received.
* `--reactions`: Number of likes/celebrates on the comment.
* `--replies`: Number of replies received back.
* `--conversations`: Meaningful 1-on-1 dialogue or DMs initiated.

#### Step 2: Run the 2-Week / 4-Week Analytics Review
Run the metrics review CLI to view a full breakdown:

```bash
.venv/bin/python -m scripts.review_metrics --weeks 2
```

The report will display:
1. **Total Posts Evaluated vs. Skipped:** Check your skip rate (aim for 40%–60% skipping of low-value announcements).
2. **ICP Tier Breakdown:** Ensure the majority of notifications are Tier A.
3. **Top Post Categories:** Review which retail/commercial categories generate the most alerts (e.g. *Retail Distribution & Expansion*, *On-Shelf Availability*).
4. **Engagement by Mode:** Compare outcomes between **Company Page** vs. **Personal Profile** (Vitrag / Riddhi).

#### Step 3: Target List Maintenance
* If a Tier B or C contact produces 0 replies or only routine announcements over 4 weeks, set `active: false` in `profiles.yml` or remove them to preserve scraping budget.
* If a Tier A contact frequently discusses distribution challenges with high reply rates, keep them active and consider setting a specific `voice` override.

---

## Summary Checklist for Next Work Session

- [ ] **1. Run a script or manually process `Daily Likes n comments - Sheet1.csv`** to pick the top 30–50 Tier A FMCG targets.
- [ ] **2. Update `config/profiles.yml`** with the new personal profiles (and optional `voice` parameters).
- [ ] **3. Update `config/accounts.yml`** with any new company pages.
- [ ] **4. Run `python -m src.main --seed-profiles`** to seed SQLite without notifying.
- [ ] **5. Run `python -m src.main --once`** to verify a single poll cycle end-to-end.
- [ ] **6. In 2 weeks, run `python -m scripts.review_metrics --weeks 2`** to review conversation metrics.
