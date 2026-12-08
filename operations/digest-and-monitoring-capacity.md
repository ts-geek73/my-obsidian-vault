# LinkedIn Monitoring & Weekly Digest: Simplified Capacity & Cost Model

---

## 1. Executive Summary

This document outlines the exact account capacity and cost model for our **current active setup**:
* **Prospect Monitoring:** **120 profiles**, checked every **60 minutes** with a **7-day cooldown**.
* **Monday Weekly Digest:** **3 accounts** (GrowSights, TechStaunch, Riddhi), checked **once weekly** (max **5 checks/month**).

We compare two approaches for the Weekly Digest:
1. **Option A (All Apify):** Apify checks both company pages and Riddhi's profile.
2. **Option B (Hybrid):** Official LinkedIn Pages API for GrowSights & TechStaunch + Apify for Riddhi's profile.

---

## 2. Polling Logic & Cooldown Rules

### Prospect Monitoring (120 Profiles)
* **Cadence:** Scheduler runs every 60 minutes.
* **7-Day Cooldown:** When a post is detected and commented on, that profile enters a 7-day cooldown.
* **Skip Logic:** Profiles in cooldown are excluded from Apify polling, consuming **zero API credits** for 7 days.
* **Max 5 Events/Month:** Within a 31-day month, a profile can enter cooldown at most 5 times ($31 / 7 \approx 4.4$).

### Weekly Digest Monitoring (3 Accounts, Max 5 Checks/Month)
* **Cadence:** Once per week on Monday morning ($31 \text{ days} / 7 \approx 4.4 \rightarrow \text{max } \mathbf{5\text{ checks/month}}$).
* **Accounts Monitored:**
  1. GrowSights Company Page (Owner: Surya)
  2. TechStaunch Company Page (Owner: Shrey)
  3. Riddhi Personal Profile (Owner: Harsh)
* **Volume:** 3 accounts $\times$ 5 weekly checks = **15 checks/month total**.

---

## 3. Weekly Digest: Option A vs. Option B

| Feature | Option A: All Apify (Recommended & Fast) | Option B: Hybrid (Official API + Apify) |
| :--- | :--- | :--- |
| **GrowSights & TechStaunch** | Apify Company Scraper | **Official LinkedIn Pages API** (Free) |
| **Riddhi Profile** | Apify Post Search | **Apify Post Search** |
| **Monthly Apify Checks** | 15 checks/month (3 accounts $\times$ 5) | **5 checks/month** (Riddhi only) |
| **Monthly Digest Cost** | **$0.03 / month** | **$0.01 / month** |
| **Additional Free Accounts** | **0** (absorbed by 120-profile pool) | **0** (absorbed by 120-profile pool) |
| **Maintenance & Setup** | Zero setup (uses existing `APIFY_TOKEN`) | Requires LinkedIn Developer App + OAuth setup |
| **Token Expiry Risk** | None (static Apify token) | **60-Day Expiry:** OAuth token expires every 60 days |

---

## 4. Option B Constraint: 60-Day Token Expiry & Slack Warning

* **The Limitation:** Official LinkedIn Page Access Tokens expire strictly after **60 days**.
* **Automated Renewal Alert (Day 50):**
  * The store tracks the token issue date (`token_created_at`).
  * When token age reaches **50 days (10 days before expiry)**, the Monday scheduler sends an actionable alert to the private admin Slack channel:
    > ⚠️ **Action Required: LinkedIn API Token Expiring in 10 Days**  
    > *The LinkedIn Pages access token for GrowSights & TechStaunch expires on `<YYYY-MM-DD>`.*  
    > *Please regenerate the token and update `LINKEDIN_PAGE_ACCESS_TOKEN` in `.env` to prevent digest failures.*

---

## 5. Master Capacity Table (Current 120-Profile Implementation)

### Apify Free Account Rules:
* Each free account provides **$5.00/month credit**.
* Scrape rate: **$2.00 per 1,000 items** ($0.002 per check).
* Capacity per free account: **2,500 checks/month** ($5.00 / $0.002).
* Safe side buffer: Accounts $\times$ 1.10 (rounded up).

---

### Master Capacity Table

| Pipeline | Monitored Profiles / Pages | Polling Interval & Cooldown | Checks / Profile / Month | Total Checks / Month | Total Monthly Cost | Free Accounts Needed | Safe Side (+10%) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **120 Profiles (Worst-Case)** | 120 prospect profiles | 60-min, $k=0$ (no cooldowns active) | 720 | 86,400 | $172.80 | 35 | **39** |
| **120 Profiles (Realistic)** | 120 prospect profiles | 60-min + 7-day cooldown ($k=2$) | 384 | 46,080 | $92.16 | 19 | **21** |
| **Weekly Digest (Option A)** | 2 Companies + 1 Profile | Weekly (max 5 checks/month) | 5 | 15 | $0.03 | **0 additional** | **0 additional** |
| **Weekly Digest (Option B)** | 1 Profile on Apify (2 on Official API) | Weekly (max 5 checks/month) | 5 | 5 | $0.01 | **0 additional** | **0 additional** |
| **TOTAL (Realistic + Digest)**| **120 Profiles + 3 Digest Accounts**| **60-min + 7d cooldown + Weekly Digest** | — | **46,095** | **$92.19** | **19** | **21 Accounts** |

> **Summary:**  
> 1. Running the 120 profiles with a 60-minute poll and 7-day cooldown requires **19 to 21 free accounts** under normal activity ($k=2$).  
> 2. The Weekly Digest adds only **5 to 15 checks/month ($0.01 – $0.03)**, requiring **0 extra accounts**.
