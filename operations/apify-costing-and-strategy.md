# LinkedIn Monitoring & Intelligence: Master Strategy & Cost Document

---

## Rework Risk Assessment

* **Pricing Model Assumption:** Relying on the Free Plan for recurring automated production runs.
* **Why It Breaks:** Apify's baseline Starter Plan is $19.00/month ($17.00/month billed annually) with $19.00 of included usage credit. The Free Plan caps compute at a hard $5.00/month limit, limits community Actor executions to 5 URLs per run, and applies daily trial locks that halt automated jobs mid-month.
* **Real Cost of Free Plan:** Unhandled API failures, broken webhook pipelines, missing post alerts, and dropped lead monitoring data.
* **Correct Path:** Deploy on the Apify Starter Plan ($19.00/month) to guarantee automated scheduling, and reserve the Free Plan exclusively for manual ad-hoc testing.

---

## Section 1: Executive Overview & Volume Matrix

This document defines the dual-approach pricing, technical boundaries, and operational framework for tracking public LinkedIn profiles, company posts, and engagement via Apify.

### Core Tracking Metrics

* **Primary Objective:** Extract profile metadata, monitor published posts, and collect comment and reaction analytics.
* **UK/US Specific Cohort:** 78 prioritized companies (64 UK-based + 14 US-based).
* **All-Region Global Cohort:** 1,048 profiles (includes global regional monitoring, UK/US corporate targets, and designated US leadership/nickname tracking).
* **Cadence:** 5 automated check cycles per month across all monitored targets.

---

## Section 2: Platform Plan Clarification (Base Plan vs. Free Plan)

### Plan Features Comparison

| Feature / Resource | Apify Free Plan ($0/mo) | Apify Starter Plan ($19/mo Base) |
| :--- | :--- | :--- |
| **Monthly Credit Allowance** | **$5.00 / month** (no rollover) | **$19.00 / month** ($17/mo annual) |
| **Actor RAM Ceiling** | 16 GB max | 64 GB RAM (32 GB single run max) |
| **Concurrent Runs** | 5 to 25 limited runs | 32 concurrent runs |
| **API & Webhook Access** | Manual / strictly rate-limited | Unlimited webhook triggers & scheduled jobs |
| **Store Actor Limits** | Subject to developer trial caps | Full access without community trial locks |
| **Account Risk** | 0% (Cookieless public scraping) | 0% (Cookieless public scraping) |

### 1. What the Free Plan Covers
* Manual, one-off testing of individual profile URLs.
* Low-volume development runs where total compute remains strictly under $5.00 across the entire month.

### 2. What the Free Plan Does Not Cover
* **Automated Webhooks & Scheduled Runs:** Reaching the $5.00 threshold triggers an automatic hard stop, dropping scheduled polling.
* **Store Actor Trial Caps:** Many public LinkedIn scrapers restrict free accounts to 5 to 25 records per execution or enforce daily execution throttles.
* **High-Frequency Batch Jobs:** Cannot process multi-URL batch queues concurrently without hitting platform throttles.

### 3. Affordability & Recommended Base Plan
* **Primary Recommendation:** **Apify Starter Plan ($19.00 / month)**.
* **Why It Works:** The $19.00 base subscription functions as a dollar-for-dollar usage credit deposit. It covers up to $19.00 of actual compute fees and removes trial locks, enabling automated webhook triggers and reliable batch runs.

---

## Section 3: Dual-Approach Pricing & Data Plans

### Standard Billing Formula

```text
Total Monthly Cost = Base Plan Fee ($19.00) + max(0, Usage Cost - $19.00 Included Credit)
```

---

### Approach 1: UK & US-Based Companies (78 Profiles Cohort)

* **Target Volume:** 78 profiles (64 UK companies + 14 US companies).
* **Cadence:** 5 runs per month.
* **Total Monthly Executions:** 78 x 5 = **390 checks / month**.

#### Pricing Scenarios for Approach 1

| Option | Scraper Scope / Data Depth | Usage Rate | Usage Cost (390 Checks) | Free Plan Status | Starter Plan ($19/mo) Final Cost |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Option 1** | Standard Profile Check | $3.00 / 1k profiles | **$1.17** | Fits $5 credit *(fails on concurrency caps)* | **$19.00 / month** (100% covered) |
| **Option 2** | Detailed Profile Scraper | $4.00 / 1k profiles | **$1.56** | Fits $5 credit *(fails on concurrency caps)* | **$19.00 / month** (100% covered) |
| **Option 3** | Live Lead Enrichment | $6.00 / 1k profiles | **$2.34** | Fits $5 credit *(fails on concurrency caps)* | **$19.00 / month** (100% covered) |
| **Option 4** | Posts + Summary Engagement | $2.00 / 1k posts | **$0.78** | Fits $5 credit *(fails on concurrency caps)* | **$19.00 / month** (100% covered) |
| **Option 5** | Posts + Moderate Comments (5/check) | $2.00 / 1k items | **$3.90** | Fits $5 credit *(fails on concurrency caps)* | **$19.00 / month** (100% covered) |
| **Option 6** | Posts + Deep Comments (11/check) | $2.00 / 1k items | **$8.58** | **Exceeds $5 Free Credit** | **$19.00 / month** (100% covered) |

#### Approach 1 Plan Analysis
* **What the Base Plan Covers:** The $19.00 Starter Plan covers all 390 monthly checks across Options 1 through 6 with zero overage charges.
* **What the Free Plan Covers:** Options 1 through 5 fall under $5.00 in raw usage, but cannot run reliably due to platform trial limits on community Actors.
* **What the Free Plan Does Not Cover:** Option 6 ($8.58) immediately exceeds the monthly free limit. Production webhook automation is blocked across all options.
* **Recommended Path:** Starter Plan ($19.00/month). It leaves over $10.00 to $18.00 in surplus usage credits each month to absorb future account additions.

---

### Approach 2: All-Region Company Profiles (1,048 Profiles Cohort)

* **Target Volume:** 1,048 profiles (includes 78 UK/US profiles + 970 global regional targets + US leadership and nickname tracking).
* **Cadence:** 5 runs per month.
* **Total Monthly Executions:** 1,048 x 5 = **5,240 checks / month**.

#### Pricing Scenarios for Approach 2

| Option | Scraper Scope / Data Depth | Usage Rate | Usage Cost (5,240 Checks) | Free Plan Status | Starter Plan ($19/mo) Final Cost |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Option 1** | Standard Profile Check | $3.00 / 1k profiles | **$15.72** | **Exceeds $5 Free Credit** | **$19.00 / month** (100% covered) |
| **Option 2** | Detailed Profile Scraper | $4.00 / 1k profiles | **$20.96** | **Exceeds $5 Free Credit** | **$20.96 / month** ($1.96 overage) |
| **Option 3** | Live Lead Enrichment | $6.00 / 1k profiles | **$31.44** | **Exceeds $5 Free Credit** | **$31.44 / month** ($12.44 overage) |
| **Option 4** | Posts + Summary Engagement (Recommended) | $2.00 / 1k posts | **$10.48** | **Exceeds $5 Free Credit** | **$19.00 / month** (100% covered) |
| **Option 5** | Posts + Moderate Comments (5/check) | $2.00 / 1k items | **$52.40** | **Exceeds $5 Free Credit** | **$52.40 / month** ($33.40 overage) |
| **Option 6** | Posts + Deep Comments (11/check) | $2.00 / 1k items | **$115.28** | **Exceeds $5 Free Credit** | **$115.28 / month** ($96.28 overage) |

#### Approach 2 Plan Analysis
* **What the Base Plan Covers:**
  * **Option 1 (Profiles)** and **Option 4 (Posts + Engagement)** are **100% covered** by the $19.00 credit with zero extra cost.
  * For Option 4 ($10.48 usage), you retain **$8.52 in unused credit** every month.
* **What the Free Plan Covers:** None of the options can run on the Free tier. The 5,240 monthly runs require between $10.48 and $115.28, which exceeds the $5.00 credit cap within the first week.
* **What the Free Plan Does Not Cover:** Automated scheduling, batch executions, and webhooks are unavailable at this volume on the Free tier.
* **Recommended Path:** **Starter Plan with Option 4 ($19.00/month flat)**. It captures recent post copy, publishing dates, and total engagement numbers without generating any overage bill.

---

## Section 4: Data Coverage & Exclusions Clarification

### 1. Data Extracted Under Paid Base & Data Plans

* **Profile Metadata:** Full name, current headline, bio/summary, country, city, profile URL, and Open-to-Work badges.
* **Work & Educational Background:** Company names, job titles, tenures, educational institutions, degrees, and listed skills.
* **Published Post Content:** Post body text, timestamps, media URLs, embedded document links, and article attachments.
* **Public Engagement Totals:** Like counts, comment counts, share counts, and reaction type distributions (celebrate, insightful, funny, love).
* **Public Comment Details (Options 5 & 6):** Comment author names, profiles, and comment text.
* **Target Network Tracking:** Filtered monitoring for designated US entities and regional nickname/alias profile groups.

---

### 2. Excluded Private Metrics (Inaccessible on Any Scraper)

Platform security architecture and privacy policies prevent any third-party scraper from collecting the following metrics:

* **Post Impressions / Reach:** Internal creator analytics visible only to the profile owner or company page admin.
* **Direct Messages & Inbox Exchanges:** Private communications requiring authenticated user account sessions.
* **Conversations Started:** Downstream sales outreach metrics managed outside of public post data.
* **Profile / Page Visitor Logs:** Private analytics recorded within LinkedIn's closed telemetry.
