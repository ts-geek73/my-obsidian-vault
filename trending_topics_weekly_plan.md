# Monday Trending Topics & Persona-Matched Daily Content Plan Engine
**System Architecture & Technical Design Specification**
*Project: `linkedin-watcher` | Target: Retail & FMCG Content Planning*

---

## 1. Executive Summary

This document specifies the automated workflow for discovering weekly trending retail/FMCG topics every Monday morning, categorizing them against predefined domain taxonomy, adapting them to specific company and personal brand tones, and injecting them into the Slack weekly content plan and daily reminders.

### Key Objectives
1. **Automated Monday Discovery (08:30 IST):** Unattended ingestion of trending industry topics without paid scraping APIs or fragile browser sessions.
2. **Category Alignment:** Direct mapping to the 6 core pillars defined in `config/prompts/company_page.yml` and `config/prompts/personal_profile.yml`.
3. **Multi-Tone Routing:** Dynamic prompt adaptation for:
   - **GrowSights (Company):** Witty, clever, playful FMCG peer voice.
   - **Riddhi (Personal Profile):** Operational, systems-led, on-shelf execution & latency focus.
   - **Vitrag (Personal Profile):** Commercial, buyer dynamics, rate of sale & promo economics.
4. **Daily Plan Integration:** Auto-generating a 5-day posting schedule (Monday–Friday) delivered via Slack at 09:00 IST to account owners.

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
        Dedupe --> Group["Category Clustering<br/>(Rule-based + Keywords)"]
    end

    subgraph Synthesis["3. LLM Trend Synthesis (Gemini / Groq)"]
        Group --> LLM["Synthesizer Prompt<br/>(Extract Top 5 Weekly Stories)"]
        LLM --> ToneCompany["GrowSights Tone<br/>(Witty / Clever / FMCG)"]
        LLM --> ToneRiddhi["Riddhi Persona<br/>(Systems / Execution / Latency)"]
        LLM --> ToneVitrag["Vitrag Persona<br/>(Commercial / Velocity / Deals)"]
    end

    subgraph Storage["4. Persistence & Plan"]
        ToneCompany & ToneRiddhi & ToneVitrag --> DB[("SQLite: watcher.db<br/>weekly_trending_topics")]
        DB --> PlanState["Content Plan Pre-Fill Cache"]
    end

    subgraph Delivery["5. Slack Delivery (Monday 09:00 IST)"]
        PlanState --> SlackReminder["Monday 09:00 IST Plan Reminder DM<br/>(Includes 5-day topic recommendations)"]
        PlanState --> SlackModal["Weekly Content Plan Modal<br/>(One-click 'Insert Trending Topic' buttons)"]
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

## 5. Daily Plan Structure (Monday – Friday)

The 5-day schedule is structured so each day explores a specific angle of the week's dominant themes:

| Day | Standard Pillar | Typical Hook Type |
| :--- | :--- | :--- |
| **Monday** | **Product & Innovation** | Highlighting a new launch, packaging shift, or challenger brand move. |
| **Tuesday** | **Shopper & Pricing** | Consumer habits, impulse dynamics, promotional depth trade-offs. |
| **Wednesday**| **Distribution & Expansion** | New retail listings, door expansion challenges, nationwide rollouts. |
| **Thursday** | **On-Shelf Execution** | Stockout rates, merchandising audit latency, store operations. |
| **Friday** | **Commercial Velocity** | Rate of sale, repeat demand, weekend shopping basket economics. |

---

## 6. Slack User Interface & Deliverables

### 6.1 Monday 09:00 AM Plan Reminder (Enhanced DM)
Delivered to account owners when the Monday reminder fires:

```text
👋 Good morning @Harsh! What is your content plan for Riddhi for week Nov 03 – Nov 09, 2026?

🔥 Trending Retail Topics & Suggested Daily Hooks for Riddhi:
• Mon (Innovation): Supermarket challenger brand listings surge — Hook: Listing won vs supply chain capacity.
• Tue (Shopper): Basket sizes drop as private label expands — Hook: Assortment rationalization pressure.
• Wed (Distribution): Nationwide 300-door supermarket rollout — Hook: Inventory correction latency across estate.
• Thu (Execution): Real-time shelf audits replace weekly checks — Hook: Store team actionability vs data volume.
• Fri (Velocity): Weekend stockout risk on promotional end-caps — Hook: Buffer stock placement efficiency.

[ ➕ Set My Plan (Pre-filled with Trends) ]   [ 💡 Marketing Ideas ]
```

### 6.2 Plan Modal Auto-Fill Integration
Inside the `Weekly Content Plan` modal:
- A button labeled **"✨ Use Trending Suggestion"** appears next to each day row.
- Clicking the button automatically populates the text input with the tailored topic hook, saving manual typing while allowing full user editing.

---

## 7. Database Schema (Additive SQLite)

In compliance with project rule `DB-3` (additive changes only, no drops/renames), a new table persists trending topic runs:

```sql
CREATE TABLE IF NOT EXISTS weekly_trending_topics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    week_start TEXT NOT NULL,           -- YYYY-MM-DD (Monday in IST)
    created_at TEXT NOT NULL,           -- UTC ISO-8601
    account_slug TEXT NOT NULL,         -- 'growsights', 'riddhi', 'techstaunch'
    category TEXT NOT NULL,             -- Category from prompt config
    headline TEXT NOT NULL,             -- Cleaned news headline
    source_url TEXT NOT NULL,           -- Original article or Google News URL
    day_name TEXT NOT NULL,             -- 'Monday', 'Tuesday', ..., 'Friday'
    suggested_topic TEXT NOT NULL,      -- Full topic title
    suggested_hook TEXT NOT NULL,       -- Persona-tailored draft hook
    UNIQUE(week_start, account_slug, day_name)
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

