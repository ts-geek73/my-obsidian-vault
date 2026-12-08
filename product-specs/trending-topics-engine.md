# Monday Trending Topics & Persona-Matched Content Engine (Weekly 10-15 Drop)
**System Architecture & Technical Design Specification**
*Project: `linkedin-watcher` | Target: Retail & FMCG Content Planning*

---

## 1. Executive Summary

This document specifies the automated workflow for discovering weekly trending retail/FMCG topics every Monday morning, categorizing them against predefined domain taxonomy, adapting them to specific company and personal brand tones, and dropping **10–15 curated trending topics & hooks** into Slack every Monday at 09:00 IST to power the weekly content strategy.

### Key Objectives
1. **Automated Monday Discovery (08:30 IST):** Unattended ingestion of trending industry topics without paid scraping APIs or fragile browser sessions.
2. **Category Alignment:** Direct mapping across the 6 core pillars defined in [`company_page.yml`](file:///home/tsgeek73/Desktop/Projects/linkedin-watcher/config/prompts/company_page.yml) and [`personal_profile.yml`](file:///home/tsgeek73/Desktop/Projects/linkedin-watcher/config/prompts/personal_profile.yml).
3. **Multi-Tone Routing:** Dynamic prompt adaptation for:
   - **GrowSights (Company):** Witty, clever, playful FMCG peer voice.
   - **Riddhi (Personal Profile):** Operational, systems-led, on-shelf execution & latency focus.
   - **Vitrag (Personal Profile):** Commercial, buyer dynamics, rate of sale & promo economics.
4. **Curated Monday Drop (10–15 Topics):** Ingest and synthesize **10–15 high-signal topics & hooks** delivered via Slack at 09:00 IST every Monday to account owners.

---

## 2. End-to-End System Flow

```mermaid
flowchart TD
    subgraph Trigger["1. Schedule & Ingestion (Monday 08:30 IST)"]
        Cron["APScheduler Cron: Mon 08:30 IST"] --> GNews["Google News RSS<br/>(6 Targeted FMCG Queries, when:7d)"]
        Cron --> GTrends["Google Trends RSS<br/>(Country-Level Spikes: GB / US)"]
    end

    subgraph Processing["2. Deduplication & Clustering"]
        GNews & GTrends --> Dedupe["URL & Title Deduplication<br/>(SHA-256 + RapidFuzz 80%)"]
        Dedupe --> Group["Category Clustering<br/>(Rule-based + Keywords across 6 Pillars)"]
    end

    subgraph Synthesis["3. LLM Trend Synthesis (Gemini / Groq)"]
        Group --> LLM["Synthesizer Prompt<br/>(Generate Curated 10–15 Topics & Hooks)"]
        LLM --> ToneCompany["GrowSights Tone<br/>(Witty / Clever / FMCG)"]
        LLM --> ToneRiddhi["Riddhi Persona<br/>(Systems / Execution / Latency)"]
        LLM --> ToneVitrag["Vitrag Persona<br/>(Commercial / Velocity / Deals)"]
    end

    subgraph Storage["4. Persistence & Plan"]
        ToneCompany & ToneRiddhi & ToneVitrag --> DB[("SQLite: watcher.db<br/>weekly_trending_topics")]
        DB --> PlanState["Trending Topic Cache & Digest Store"]
    end

    subgraph Delivery["5. Slack Delivery (Monday 09:00 IST)"]
        PlanState --> SlackDrop["Monday 09:00 IST Trending Drop DM<br/>(Top 10–15 Curated Topics & Persona Hooks)"]
        PlanState --> SlackModal["Weekly Content Plan Modal<br/>(Pick & Insert Trending Topics into Days)"]
        PlanState --> HomeTab["Slack App Home Tab<br/>(Weekly Trends Dashboard)"]
    end
```

---

## 3. Category & Ingestion Specification

### 3.1 Domain Categories

The taxonomy is derived directly from the application's production prompt configs:

| Category Name | Core Focus Areas | Source Config |
| :--- | :--- | :--- |
| **Retail Distribution & Listings / Expansion** | Supermarket listings (Tesco, Waitrose, Sainsbury's, M&S), nationwide rollouts, footprint growth. | Both |
| **On-Shelf Availability & Operations** | Stockouts, inventory signal latency, store audits, merchandising, supply chain execution. | Both |
| **Rate of Sale & Commercial Performance** | Repeat demand, sales velocity, basket share, inventory turnaround, challenger brand dynamics. | Both |
| **Pricing & Promotional Economics** | Discount depth, margin impact, promotional elasticity, trade spend, cost of goods. | Personal |
| **Product Innovation & Launch** | New SKUs, flavours, NPD, packaging revamps, challenger brand positioning. | Company |
| **Shopper Behaviour & Insights / Founder Journey** | Impulse buying, category disruption, founder milestones, shopper habits. | Both |

---

### 3.2 Data Ingestion Architecture

Ingestion uses unauthenticated RSS endpoints, avoiding Apify compute costs and rate-limit fragility:

```text
https://news.google.com/rss/search?q={query}&hl={hl}&gl={gl}&ceid={ceid}
https://trends.google.com/trending/rss?geo={geo}
```

#### Ingestion Query Matrix

| Target Category | Google News RSS Query (`q`) | Parameters |
| :--- | :--- | :--- |
| **Retail Distribution** | `(supermarket OR grocery OR retail) AND (listing OR rollout OR expansion OR Tesco OR Sainsbury OR Waitrose OR "Marks & Spencer") when:7d` | `hl=en-GB&gl=GB&ceid=GB:en` |
| **On-Shelf Availability** | `("on-shelf availability" OR "out of stock" OR "supply chain" OR "store operations" OR merchandising) AND (retail OR FMCG) when:7d` | `hl=en-GB&gl=GB&ceid=GB:en` |
| **Rate of Sale & Velocity** | `("rate of sale" OR velocity OR "repeat purchase" OR "sales growth" OR "shelf space") AND (CPG OR FMCG OR retail) when:7d` | `hl=en-GB&gl=GB&ceid=GB:en` |
| **Pricing & Promotions** | `(promotions OR discounting OR margin OR inflation OR "private label") AND (supermarket OR grocery) when:7d` | `hl=en-GB&gl=GB&ceid=GB:en` |
| **Product Innovation** | `("new product" OR NPD OR "new flavour" OR "challenger brand" OR "new SKU") AND (FMCG OR beverage OR food) when:7d` | `hl=en-GB&gl=GB&ceid=GB:en` |
| **Shopper Behaviour** | `("shopper behaviour" OR "basket size" OR "consumer trends" OR "impulse buying") AND (grocery OR retail) when:7d` | `hl=en-GB&gl=GB&ceid=GB:en` |
| **Macro Trends (Spikes)** | N/A (Google Trends RSS) | `geo=GB` & `geo=US` |

---

## 4. Persona & Tone Transformation Matrix

When raw news items are clustered into a verified trend, the synthesizer generates 3 distinct perspectives for the 5 working weekdays (Monday through Friday):

```
                        Raw Trend Ingested:
"UK Supermarkets adopt AI computer-vision cameras to detect shelf stockouts in real time"
                                  │
         ┌────────────────────────┼────────────────────────┐
         ▼                        ▼                        ▼
┌──────────────────┐    ┌──────────────────┐    ┌──────────────────┐
│ GrowSights       │    │ Riddhi           │    │ Vitrag           │
│ (Company Page)   │    │ (Personal)       │    │ (Personal)       │
└────────┬─────────┘    └────────┬─────────┘    └────────┬─────────┘
         ▼                       ▼                       ▼
"Shelf cameras are      "High-tech sensors      "Detecting out-of-
great, but someone      mean nothing if field   stocks is table
still has to jog to     teams operate on a      stakes. The real test
the stockroom for the   48-hour latency loop.   is whether missing
matcha cans. 📸😂       Fix the replenishment   SKUs leak your rate of
Let's hope staff get    loop first."            sale to competitor
roller skates."                                 brands permanently."
```

### Profile Guidelines Summary

| Dimension | GrowSights (Company) | Riddhi (Systems & Execution) | Vitrag (Commercial & Shopper) |
| :--- | :--- | :--- | :--- |
| **Tone** | Playful, witty, clever, observant | Analytical, operational, curious | Direct, commercially astute, confident |
| **Perspective** | FMCG peer who genuinely gets retail | Post-listing realities: operations, latency | Commercial trade-offs: velocity vs reach |
| **Length** | 1–2 lines (strictly 2 sentences, ≤35 words) | 1–3 sentences (target 20–45 words) | 1–3 sentences (target 20–45 words) |
| **Emojis/Hashtags**| Max 1–2 emojis; 0 hashtags | 0 emojis; 0 hashtags | 0 emojis; 0 hashtags |
| **Key Contrast** | Consumer hype vs retail reality | Tech hype vs store execution speed | Distribution reach vs baseline repeat |

---

## 5. Weekly Curated Topics Structure (Grouped by Category with Metrics & Summary)

The engine groups 10–15 curated topics under the 6 core domain categories. Instead of generic draft hooks, it delivers **actionable intelligence, publication volume metrics, search spike volume, and posting selection summaries** to help the team manually pick what to write about:

### Topic Item Structure
1. **Topic Title & Verified URL**: Clean link to the primary article or news story.
2. **Metrics / Signals**:
   - **Articles Published Count**: Volume of industry publications covering the topic in the trailing 7 days (e.g. *3 articles — The Grocer, Retail Gazette*).
   - **Search Volume Count**: Search traffic spike volume from Google Trends (e.g. *10K+ searches* or *Active Industry Search*).
3. **Summary & Posting Selection Guidance**:
   - 2–3 sentence factual summary explaining the market event.
   - Strategic guidance on why to choose this topic and what discussion angles to explore when drafting a LinkedIn post manually.

---

## 6. Slack User Interface & Deliverables

### 6.1 Monday 09:00 AM Trending Intelligence Drop (Slack Channel & DMs)
Delivered to the weekly digest channel and account owner DMs:

```text
🔥 *Weekly Retail & FMCG Trending Intelligence Drop*
📅 *Week of:* Nov 02 – Nov 08, 2026
Curated industry news signals, publication volume, search trends, and topic summaries to guide your weekly content plan:

📂 *Retail Distribution & Expansion*
• *1. <https://news.google.com/...|Challenger beverage brands secure nationwide Waitrose & Sainsbury's listings>*
  📊 *Metrics:* 4 articles published (The Grocer, Retail Gazette) • 📈 Search Spike: 10K+ searches
  📝 *Summary:* Independent CPG brands rapidly expand door counts across major UK grocers. Good for posts discussing supply chain buffer stock, EDI ordering cadence, or the operational reality of shelf execution after winning a listing.

• *2. <https://news.google.com/...|M&S expands regional food halls with local supplier focus>*
  📊 *Metrics:* 2 articles published (Retail Gazette, The Grocer) • 📈 Search Spike: 5K+ searches
  📝 *Summary:* M&S accelerates regional food hall rollouts with localized challenger brand assortments. Good for posts analyzing regional listing trials versus national rollouts.

📂 *On-Shelf Availability & Operations*
• *3. <https://news.google.com/...|Supermarkets trial AI computer vision shelf cameras to detect inventory stockouts>*
  📊 *Metrics:* 3 articles published (The Grocer, Retail Insight) • 📈 Search Spike: 20K+ searches
  📝 *Summary:* Automated vision systems alert floor staff when fast-moving facings run empty. Good for posts comparing automated stockout detection with physical store restocking latency.

[ ➕ Open Content Plan Modal ]   [ 💡 Marketing Ideas ]
```

### 6.2 Plan Modal Auto-Fill Integration
Inside the `Weekly Content Plan` modal:
- Account owners can pick any topic from the weekly trending list directly into any weekday (Monday through Friday) using a dropdown or auto-suggest picker.

---

## 7. Database Schema (Additive SQLite)

In compliance with project rule `DB-3` (additive changes only, no drops/renames), a new table persists weekly trending topic runs:

```sql
CREATE TABLE IF NOT EXISTS weekly_trending_topics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    week_start TEXT NOT NULL,           -- YYYY-MM-DD (Monday in IST)
    created_at TEXT NOT NULL,           -- UTC ISO-8601
    account_slug TEXT NOT NULL,         -- 'growsights', 'riddhi', 'techstaunch'
    category TEXT NOT NULL,             -- Category from prompt config
    headline TEXT NOT NULL,             -- Cleaned news headline
    source_url TEXT NOT NULL,           -- Original article or Google News URL
    item_index INTEGER NOT NULL,        -- 1 to 15
    suggested_topic TEXT NOT NULL,      -- Full topic title
    suggested_hook TEXT NOT NULL,       -- Persona-tailored draft hook
    UNIQUE(week_start, account_slug, item_index)
);

CREATE INDEX IF NOT EXISTS idx_trending_topics_week_slug 
ON weekly_trending_topics(week_start, account_slug);
```

---

## 8. Resilience, Cost & Operational Boundaries

1. **Zero Recurring Cost:** Google News and Google Trends RSS feeds are free and unauthenticated.
2. **Network Resilience (NET-1, NET-6):**
   - 10.0s timeout on all HTTP requests via `httpx`.
   - Automatic retry with jitter if an RSS endpoint returns HTTP 429/503.
3. **Graceful Fallback:** If RSS fetch fails completely, the fallback mechanism supplies historical evergreen pillars so the Monday 09:00 AM reminder is never delayed.
4. **LLM Budget:** Generates one batched request per account per week (3 LLM calls total on Monday morning), consuming < 4,000 tokens per week.

---

## 9. Extra Remaining Tasks & Upcoming Enhancements

### 9.1 Dual-Tone Comment Generation for Company Pages (GrowSights)
- **Objective:** Every company post monitored under GrowSights must generate **two** distinct comment options instead of one:
  1. **Comment 1 (Gen-Z / Playful):** The current company page voice — witty, clever, funny, slightly sarcastic tone (1–2 emojis allowed).
  2. **Comment 2 (Clear & Professional):** Commercially astute, direct, confident, and observant tone matching **Vitrag's persona/tone**, tailored specifically for the company page.
- **Rules & Constraints (Applies to Both Comments):**
  - Strictly 2 sentences.
  - Maximum 35 words (under 320 characters).
  - Grounded in FMCG/retail reality, rate of sale, or shelf execution.
  - Ends in `.` or `?`, no clichés, no unsolicited pitch of GrowSights.
- **Implementation Scope:**
  - Update [`config/prompts/company_page.yml`](file:///home/tsgeek73/Desktop/Projects/linkedin-watcher/config/prompts/company_page.yml) system prompt, few-shot examples, output format, and retry template.
  - Update [`src/drafter.py`](file:///home/tsgeek73/Desktop/Projects/linkedin-watcher/src/drafter.py) parsing, validation, and retry logic to support dual comment generation (`comment` & `comment_b`).
  - Update [`src/notifier.py`](file:///home/tsgeek73/Desktop/Projects/linkedin-watcher/src/notifier.py) Slack card block builder to present Option 1 (Gen-Z / Funny) and Option 2 (Clear & Professional).

