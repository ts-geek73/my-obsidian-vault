# GrowSights LinkedIn Watcher — Analytics, API & Outcome Tracking Guide

## 1. Executive Summary & Problem Statement

The GrowSights LinkedIn Watcher automates post discovery, tier scoring, and comment drafting across high-priority FMCG and retail decision-makers. However, **discovery and drafting represent only the first half of the pipeline**.

```
[ Automated Discovery ] ──► [ AI Comment Draft ] ──► [ Slack Review & Publish ]
                                                              │
                                                              ▼
[ Weekly/Monthly Decisions ] ◄── [ review_metrics ] ◄── [ Outcome Logging ]
```

### The LinkedIn Blind Spot
LinkedIn does not provide public webhooks or an open API to track organic engagement (likes, replies, impressions) on personal profile comments or third-party company interactions. 

Consequently, the watcher can automatically calculate **funnel throughput** (posts evaluated, notified, skipped, and cooldown-suppressed), but it cannot automatically know what happens after a comment is published. 

* **Without outcome logging:** All downstream business metrics (Impressions, Reactions, Replies, Conversations Started, Visits) remain at **0**.
* **With outcome logging:** The team gains full visibility into which accounts, comment styles, and retail topics actually spark conversations.

---

## 2. Business Requirements

| Dimension | Business Requirement | Target Metric |
| :--- | :--- | :--- |
| **Pipeline Efficiency** | Filter routine noise (product flavour launches, generic awards, event photos). | **40% – 60% skip rate** on evaluated posts. |
| **Target Relevance** | Ensure the team focuses on genuine decision-makers (Founders, Category Buyers, Heads of Grocery). | **>70% of alerts targeting Tier A** profiles. |
| **Conversations Over Vanity** | Shift focus from passive impressions to active discussions and inbound direct messages. | Increase **replies per comment** and **conversations started**. |
| **Voice Attribution** | Measure whether personal profiles (Vitrag / Riddhi) generate more dialogue than the corporate company page. | Track and compare engagement split between **Company** vs. **Personal**. |
| **Scraping Budget Governance** | Identify unresponsive accounts to prevent wasted Apify scraping credits. | Prune accounts with zero replies after 4 weeks. |

---

## 3. The Core Challenge: Why Conversion Metrics Are Missing

The primary operational bottleneck is that **downstream engagement metrics cannot be scraped automatically**, leading to empty conversion reports unless manually entered.

### A. Technical Limitations of Apify & LinkedIn Scraping
* **Apify Scrapes Posts, Not Private Engagement:** The Apify actors scrape public post feeds from target authors. They cannot access private analytics for individual comments posted by GrowSights or team members.
* **No Comment-Level Impressions:** LinkedIn only reveals comment impressions and detailed audience reach to the author inside their personal LinkedIn app or notification tab.
* **Invisible Conversion Signals:** High-value outcomes—such as profile visits, inbound connection requests, and direct message (DM) conversations—are private account data that no third-party scraper can ever access.

### B. The Friction of the Current CLI Tool
Because scrapers cannot pull this data, outcomes must be recorded manually:
* The current CLI requires opening a terminal, copying individual URLs, and running commands manually for each post.
* As a result, outcome logging is often skipped, and review reports show `0` across all key conversion indicators.

---

## 4. The 3 Required APIs

The entire system requires **only 3 clean, focused APIs**:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        GROWIGHTS WATCHER API                           │
│                                                                        │
│  1. GET  /api/metrics?weeks=N     --> Review Metrics for past N weeks  │
│  2. POST /api/outcomes            --> Outcome Ingestion (CSV / Queue)  │
│  3. GET  /api/health              --> Health & Status Check            │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                         DATA LAYER (SQLite WAL)                        │
│                                                                        │
│   • Automatic timestamped DB backup before ingestion (.bak)            │
│   • Asynchronous queue processing for bulk file ingestion              │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 5. Complete API Specification

### 1. Review Metrics API
* **Route:** `GET /api/metrics`
* **Query Parameters:** `weeks` (Integer, default: `2`)
* **Purpose:** Pulls aggregated performance for the past `N` weeks (also powers the `/review-metrics [N]` Slack command).
* **Response:**
```json
{
  "window_weeks": 2,
  "window_start": "2026-10-06T06:00:00Z",
  "funnel": {
    "total_evaluated": 74,
    "notified": 18,
    "skipped": 0,
    "cooldown_suppressed": 56,
    "skip_rate_pct": 0.0
  },
  "tier_breakdown": {
    "A": { "notified": 18, "skipped": 0, "cooldown": 56, "total": 74 }
  },
  "engagement_by_mode": [
    {
      "mode": "company",
      "comments": 16,
      "impressions": 450,
      "reactions": 12,
      "replies": 3,
      "conversations_started": 1,
      "profile_visits": 0
    },
    {
      "mode": "personal",
      "comments": 2,
      "impressions": 0,
      "reactions": 0,
      "replies": 0,
      "conversations_started": 0,
      "profile_visits": 0
    }
  ]
}
```

---

### 2. Post Outcome Ingestion API (With CSV Upload & Queue Processing)
* **Route:** `POST /api/outcomes`
* **Content Types Supported:**
  * `multipart/form-data` (Direct CSV file upload from spreadsheet)
  * `application/json` (Batch JSON payload)
* **Expected CSV Columns:**
  `post_id, impressions, reactions, replies, conversations_started, profile_visits`
* **Architecture & Queue Processing:**
  1. **Immediate Acknowledgment:** Uploaded CSV/payload is validated and enqueued for background processing so the HTTP request never times out.
  2. **Automated Safety Backup:** Creates one timestamped copy of `watcher.db` (Rule `CLI-2`).
  3. **Batch Upsert:** Ingests and updates records in a single atomic SQLite transaction.
* **Response:**
```json
{
  "status": "queued",
  "job_id": "job_20261020_001",
  "message": "File accepted. 25 records queued for background ingestion."
}
```

---

### 3. Health Check API
* **Route:** `GET /api/health`
* **Purpose:** Minimal endpoint to verify the service is running, the database is reachable, and background workers are healthy.
* **Response:**
```json
{
  "status": "ok",
  "database": "connected",
  "uptime": "healthy"
}
```

---

## 6. Review Cadence & Business Decisions

Using `GET /api/metrics?weeks=N` (or `/review-metrics N` in Slack):

* **Every 2 Weeks:**
  * Verify that the **skip rate is between 40% and 60%** (ensuring comments are only generated when there is a meaningful retail/commercial angle).
  * Compare **personal profile vs company page** reply rates to allocate commentary volume.
* **Every 4 Weeks:**
  * Review all monitored profiles.
  * If a contact produced posts but zero replies over 4 weeks, set `active: false` in `config/profiles.yml` to preserve Apify scraping credits.
