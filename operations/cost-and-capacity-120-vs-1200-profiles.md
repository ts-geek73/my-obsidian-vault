# 120 vs. 1,200 Profiles: Cost, Capacity & Weekly Digest Model

---

## 1. Core Model & Pricing Rules

* **Polling Cadence:** Monitored profiles checked every **60 minutes**.
* **7-Day Cooldown Rule:** When a new post is notified, the profile enters a **7-day cooldown** and is excluded from Apify polling (**0 API calls, $0 cost for 7 days**).
* **Billing Rate:** **$2.00 per 1,000 checks/items** ($0.002 per item).
* **Apify Free Tier:** **$5.00/month credit** per free account $\rightarrow$ **2,500 checks per account/month**.
* **Safe Side Buffer:** Accounts $\times$ 1.10 (rounded up).

---

## 2. Prospect Monitoring Cost Table (120 vs. 1,200 Profiles)

| Monitored Profiles | Setup | Total Monthly Checks | Total Monthly Cost | Free Accounts Needed | Safe Side (+10%) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **120 Profiles** | **Without Cooldown** (Worst-case ceiling) | 86,400 | $172.80 | 35 | **39 Accounts** |
| | **With 7-Day Cooldown** (Active implementation) | 46,080 | $92.16 | 19 | **21 Accounts** |
| **1,200 Profiles** | **Without Cooldown** (Worst-case ceiling) | 864,000 | $1,728.00 | 346 | **381 Accounts** |
| | **With 7-Day Cooldown** (Active implementation) | 460,800 | $921.60 | 185 | **204 Accounts** |

---

## 3. How the Cooldown Mechanism Directly Affects Cost

1. **When a profile is IN cooldown:**
   * The scheduler skips this profile entirely before making any API request.
   * Apify is **never called** $\rightarrow$ **Cost = $0**.
2. **When a profile leaves cooldown and stays silent (e.g. 14 days without posting):**
   * The profile becomes eligible again on Day 8.
   * Apify polls this profile **every 60 minutes** looking for new content ($24 \text{ checks/day} \times 14 \text{ days} = 336 \text{ checks}$).
   * This costs $336 \times \$0.002 = \mathbf{\$0.67}$ for that profile over those 14 days.
   * Only when the profile finally posts does it re-enter the 7-day cooldown and pause polling again.

> **Takeaway:** Silent profiles that post rarely increase polling costs; active profiles that enter cooldown frequently decrease polling costs.

---

## 4. The Exact Details That Must Be Fetched for the Weekly Digest

For each of the 3 accounts (**GrowSights**, **TechStaunch**, **Riddhi**) every Monday:

| Metric to Fetch | How It Is Fetched | Items / Data Returned | Volume per Month (5 weeks) |
| :--- | :--- | :--- | :--- |
| **1. Current Follower Count** | Company / Profile details scraper | 1 metadata check per account | 3 accounts $\times$ 5 weeks = **15 checks** |
| **2. Posts Published in Window** | Post search actor (last 7 days) | ~3 to 5 posts per account | ~12 posts/week $\times$ 5 = **~60 posts** |
| **3. Reactions, Comments, Shares** | Post metrics scrape for those ~12 posts | Like/Comment/Share counters per post | Included in the ~60 post items |
| **4. Top Post Selection** | Computed locally from #3 | 0 extra API calls (math in Python) | 0 |
| **5. Planned vs. Published** | Read from config/Notion/Sheets | 0 API calls | 0 |
| **TOTAL DATA TO FETCH** | | | **~75 to 100 items / month** |

---

## 5. Why the Weekly Digest Is "Absorbed by Base"

* **The Exact Math:**
  * 1 Apify Free Account gives **$5.00/month** of credit (which buys **2,500 items/checks**).
  * 120 profiles (with 7-day cooldown) cost **$92.16/month**, which requires **19 accounts** ($19 \times \$5.00 = \$95.00$ credit).
  * That 19th account has **$2.84 of unused leftover credit** ($95.00 - $92.16).
  * The Weekly Digest's 75–100 items cost only **~$0.15 to $0.20/month**, which fits completely into the **$2.84 leftover credit** of that 19th account without needing a 20th account.

---

## 6. Standalone vs. Combined Costing Table

| Pipeline | Polling & Workload | Total Monthly Checks / Items | Monthly Cost | Free Accounts Needed | Safe Side (+10%) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Monday Weekly Digest ONLY** | 3 accounts, weekly metrics (posts, reactions, followers) | ~100 items | **$0.20** | **1 Account** | **1 Account** |
| **120 Profiles ONLY** | 60-min poll + 7-day cooldown | 46,080 checks | **$92.16** | 19 Accounts | **21 Accounts** |
| **120 Profiles + Weekly Digest** | 120 profiles + Monday digest for 3 accounts | 46,180 items | **$92.36** | **19 Accounts** | **21 Accounts** |
| **1,200 Profiles + Weekly Digest**| 1,200 profiles + Monday digest for 3 accounts | 460,900 items | **$921.80** | **185 Accounts** | **204 Accounts** |

---

## 7. Option B (Hybrid): 60-Day Token Expiry & Slack Reminder

If the **Official LinkedIn Pages API** is used for GrowSights and TechStaunch instead of Apify:
* Company metrics are 100% free; only Riddhi uses Apify (~25 items/month = **$0.05/month**).
* **60-Day Expiry Constraint:** Official LinkedIn Page Access Tokens expire strictly after **60 days**.
* **Automated Day 50 Slack Alert (10 days remaining):**
  > ⚠️ **Action Required: LinkedIn API Token Expiring in 10 Days**  
  > *The LinkedIn Pages access token for GrowSights & TechStaunch expires on `<YYYY-MM-DD>`.*  
  > *Please regenerate the token and update `LINKEDIN_PAGE_ACCESS_TOKEN` in `.env` to prevent digest interruption.*

---

## 8. Summary

1. **Weekly Digest Standalone:** Requires just **1 free Apify account** (~$0.20/month usage out of $5.00 credit).
2. **120 Profiles + Weekly Digest:** Requires **19 accounts (21 safe side)**. The digest adds 20 cents, easily fitting into the existing account allocation.
3. **1,200 Profiles + Weekly Digest:** Requires **185 accounts (204 safe side)**.
