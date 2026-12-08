# Detailed Task List: LinkedIn Comment Restructuring (Updated)

**Target Commenting Profiles:** GrowSights Company Page (for ICP Brands) • Personal Profile (Unified Vitrag/Riddhi for ICP People)  
**Codebase:** [`linkedin-watcher`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher)  
**Status:** Approved Architecture — Ready for Implementation  

---

## 1. Updated Architectural Overview & Key Decisions

Based on user guidance:
1. **Unified Personal Profile Persona**: Vitrag and Riddhi are treated as **one personal persona**. There is no division or separate routing between them.
   - **Company Page Mode**: Commenting on ICP brand/company pages ([`accounts.yml`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/config/accounts.yml)). Primary goal: brand visibility and retail credibility.
   - **Personal Profile Mode**: Commenting on ICP individuals/founders ([`config/profiles.yml`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/config/profiles.yml)). Primary goal: person-to-person engagement and starting conversations.
2. **Sheet Management**: Google Sheet deduplication and ranking will be handled **manually** by the user. The YAML configuration files ([`accounts.yml`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/config/accounts.yml) and [`profiles.yml`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/config/profiles.yml)) remain the direct source of truth.
3. **Selective Generation & High Slack Signal**:
   - Automated priority evaluation: **HIGH**, **MEDIUM**, **LOW**.
   - Output rule: Single high-conviction comment (1–3 sentences, 20–45 words) OR **`SKIP — no useful angle`**.
   - Low priority or skipped posts are silently recorded in the database without spamming Slack.
4. **Anti-Repetition & Memory**:
   - Prevent repeatedly targeting the same company or person by checking last comment date (cooldown window).
   - Ingest recent comment topics into the prompt's `RECENT COMMENTS / DUPLICATE CHECK` section to prevent repeating angles.

```mermaid
flowchart TD
    subgraph Ingest["1. Feeds & Polling"]
        CompanyPosts["Company Feeds (RSSHub)<br/>config/accounts.yml"]
        ProfilePosts["Personal Feeds (Apify)<br/>config/profiles.yml"]
    end

    subgraph DedupeCooldown["2. Deduplication & Cooldown"]
        DupCheck{"Is Post Duplicate<br/>or Too Old?"}
        CooldownCheck{"Commented within<br/>Cooldown Window?"}
        SilentSkip["Record in Store as SKIPPED<br/>(No Slack Notification)"]
    end

    subgraph EvaluationDrafting["3. Prioritization & Drafting"]
        PrioCheck{"Post Priority Evaluation<br/>(HIGH / MEDIUM / LOW)"}
        RoutePrompt["Select Prompt Mode:<br/>• GrowSights Company Page (Accounts)<br/>• Personal Profile (Profiles)"]
        InjectHistory["Fetch Target's Recent Comment History"]
        LLMCall["Generate Single Comment or SKIP<br/>(Groq / Gemini)"]
        ValidateRule{"Passes Validation?<br/>(1-3 sent, 20-45 words,<br/>no generic openings/pitches)"}
        IsSkip{"Is 'SKIP — no useful angle'?"}
    end

    subgraph DeliveryTracking["4. Delivery & Outcomes"]
        SlackCard["Send Rich Slack Notification<br/>(Company vs Personal Badge, Tier, Priority, 1 Comment)"]
        DBRecord["Record Draft & Engagement Entry<br/>(seen_posts, drafts, engagement_log)"]
        Analytics["Outcome Review Script<br/>(Replies, Visits, Conversations)"]
    end

    CompanyPosts --> DupCheck
    ProfilePosts --> DupCheck
    DupCheck -- "Yes" --> SilentSkip
    DupCheck -- "No" --> CooldownCheck
    CooldownCheck -- "Yes (Cooldown Active)" --> SilentSkip
    CooldownCheck -- "No" --> PrioCheck

    PrioCheck -- "LOW Priority" --> SilentSkip
    PrioCheck -- "HIGH or MEDIUM" --> RoutePrompt

    RoutePrompt --> InjectHistory
    InjectHistory --> LLMCall
    LLMCall --> ValidateRule
    ValidateRule --> IsSkip
    IsSkip -- "Yes (SKIP)" --> SilentSkip
    IsSkip -- "No (Comment)" --> SlackCard

    SlackCard --> DBRecord
    DBRecord --> Analytics
```

---

## 2. File-by-File Impact Matrix

| File Path | Current Role | Target Changes | Risk & Edge Cases |
|---|---|---|---|
| [`config/accounts.yml`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/config/accounts.yml) | Company accounts list with tier `a`/`b` (polling cadence). | Add `icp_tier: A \| B \| C` field to classify target importance. | Must retain existing `tier: a\|b` for polling intervals without collision. |
| [`config/profiles.yml`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/config/profiles.yml) | Monitored personal profiles with slug and URL. | Add `company_name` and `icp_tier: A \| B \| C`. | Slugs must continue matching Apify's public identifier exactly. |
| `config/prompts/company_page.yml` | *(New file)* | System prompt for GrowSights company page comments (commercial, retail execution, availability). | Keep clear instructions on single comment or `SKIP — no useful angle`. |
| `config/prompts/personal_profile.yml` | *(New file)* | Unified prompt for Personal Profile (natural, commercially aware, witty when appropriate, person-to-person). | Must prevent generic praise ("Great post") and sales pitches. |
| [`src/config.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/config.py) | App configuration and account loading. | Add `comment_cooldown_days` (default: 7) and `icp_tier` parsing in `load_accounts` and `load_profiles`. | Clean fallback defaults if `icp_tier` is omitted. |
| [`src/drafter.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/drafter.py) | AI drafting engine expecting 2 variants (`A:` & `B:`), 2 sentences. | Support single-comment drafting, persona prompt selection, `SKIP` parsing, and updated 1–3 sentence validation. | Must handle `SKIP — no useful angle` cleanly without raising parse errors. |
| [`src/store.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/store.py) | SQLite database storage (`seen_posts`, `drafts`, `feed_health`). | Add schema columns for `icp_tier`, `priority`, `action`, `skip_reason`. Implement `is_in_cooldown()` and `get_recent_comments()`. | Startup `ALTER TABLE` checks must be safe on existing `watcher.db`. |
| [`src/scheduler.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/scheduler.py) | Company feed cycle. | Check cooldown, route to `company_page` prompt, evaluate priority, suppress Slack alerts on SKIP. | Ensure skipped posts are recorded so they aren't re-evaluated every cycle. |
| [`src/profiles.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/profiles.py) | Personal profile Apify batch cycle. | Check cooldown, route to `personal_profile` prompt, evaluate priority, deliver Slack alerts. | Apify cost per poll remains intact; evaluation happens after fetch. |
| [`src/notifier.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/notifier.py) | Formats and sends Slack notifications. | Redesign Block Kit message: Commenter badge, ICP Tier, Priority rating + reason, single comment, View Post button. | Special characters (`&`, `<`, `>`) in company names and drafts must be escaped. |
| `scripts/log_outcome.py` | *(New file)* | Terminal CLI helper to log engagement outcomes (impressions, replies, conversations). | Lightweight CLI reading/writing SQLite `engagement_log`. |
| `scripts/review_metrics.py` | *(New file)* | Generates 2-week and 4-week outcome reports (replies per comment, conversation rate, skip rate). | Reads SQLite and prints markdown metrics summary. |

---

## 3. Phased Implementation Tasks

### Phase 1: Configuration & Target Data Model Updates

- [ ] **Task 1.1: Update Account & Profile Data Models**
  - **Files:** [`src/sources/base.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/sources/base.py), [`src/profiles.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/profiles.py), [`src/config.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/config.py)
  - Add `icp_tier: Literal["A", "B", "C"] = "B"` to `Account` and `ProfileAccount`.
  - Add `company_name: str = ""` to `ProfileAccount` so founder/people posts display their company context.
  - In [`src/config.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/config.py), add `comment_cooldown_days: int` to `Settings` (default: 7, env var `COMMENT_COOLDOWN_DAYS`).

- [ ] **Task 1.2: Enrich Existing YAML Configuration**
  - **Files:** [`config/accounts.yml`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/config/accounts.yml), [`config/profiles.yml`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/config/profiles.yml)
  - Add `icp_tier: A` or `icp_tier: B` tags to existing accounts.
  - Add `company_name` to profiles in [`config/profiles.yml`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/config/profiles.yml).

---

### Phase 2: Database Schema & History Tracking

- [ ] **Task 2.1: Additive Schema Migration**
  - **Files:** [`src/store.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/store.py)
  - In `Store.__init__`, execute additive column checks on `seen_posts`:
    - `icp_tier TEXT NOT NULL DEFAULT 'B'`
    - `priority_score TEXT NOT NULL DEFAULT 'UNSCORED'` (`HIGH`, `MEDIUM`, `LOW`)
    - `priority_reason TEXT`
    - `action TEXT NOT NULL DEFAULT 'NOTIFIED'` (`COMMENTED`, `SKIPPED`, `COOLDOWN_SUPPRESSED`)
    - `commenter_mode TEXT NOT NULL DEFAULT 'company'` (`company` or `personal`)
  - Update `drafts` table to allow single comment entries (`variant = 'SINGLE'`).
  - Ensure `engagement_log` table is fully active with columns:
    ```sql
    CREATE TABLE IF NOT EXISTS engagement_log (
        post_id TEXT PRIMARY KEY,
        account_slug TEXT NOT NULL,
        commenter_mode TEXT NOT NULL,
        comment_text TEXT NOT NULL,
        posted_at TEXT NOT NULL,
        impressions INTEGER DEFAULT 0,
        reactions INTEGER DEFAULT 0,
        replies INTEGER DEFAULT 0,
        profile_visits INTEGER DEFAULT 0,
        conversations_started INTEGER DEFAULT 0,
        notes TEXT,
        updated_at TEXT
    );
    ```

- [ ] **Task 2.2: Implement Cooldown & Interaction History Methods**
  - **Files:** [`src/store.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/store.py)
  - Implement `is_in_cooldown(account_slug: str, cooldown_days: int) -> bool`:
    - Query `seen_posts` for any row with `account_slug = ?` where `action = 'COMMENTED'` and `first_seen_at >= datetime.now() - cooldown_days`.
  - Implement `get_recent_comments_for_context(account_slug: str, limit: int = 3) -> list[str]`:
    - Retrieve up to `limit` previous drafts/comments for this account to populate the duplicate check prompt context.
  - Implement `get_last_comment_info(account_slug: str) -> dict | None`:
    - Returns `{ "date": datetime, "comment": str }` to display on the Slack alert card (e.g. *"Last commented: 12 days ago"*).

---

### Phase 3: Dual-Mode Prompt Engineering & Drafter Refactor

- [ ] **Task 3.1: Create Dedicated Prompt Templates**
  - **Files:**
    - `config/prompts/company_page.yml`: GrowSights company page prompt (Voice: informed, retail execution, availability, distribution, data into action. Length: 1–3 sentences, 20–40 words. Output: 1 comment or `SKIP — no useful angle`).
    - `config/prompts/personal_profile.yml`: Unified personal profile prompt (Voice: natural, commercially aware, concise, distinct observation/trade-off, witty when appropriate. Length: 1–3 sentences, 20–45 words. Output: 1 comment or `SKIP — no useful angle`).
  - Both templates must include placeholders for `{target_name}`, `{company_name}`, `{post_excerpt}`, and `{recent_comments_context}`.

- [ ] **Task 3.2: Refactor Drafter Protocol & Output Parser**
  - **Files:** [`src/drafter.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/drafter.py)
  - Define `DraftResult` dataclass:
    ```python
    @dataclass(frozen=True)
    class DraftResult:
        action: Literal["COMMENT", "SKIP", "ERROR"]
        comment: str | None
        skip_reason: str | None
        priority: Literal["HIGH", "MEDIUM", "LOW"]
        priority_reason: str
    ```
  - Update parsing logic:
    - If response matches or contains `SKIP — no useful angle` (case-insensitive), return `DraftResult(action="SKIP", comment=None, skip_reason="no useful angle", ...)`.
    - If valid comment text, extract and clean.

- [ ] **Task 3.3: Overhaul Comment Validation Rules**
  - **Files:** [`src/drafter.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/drafter.py)
  - Replace 2-sentence and 320-char checks with:
    - Sentence count: 1 to 3 sentences.
    - Word count: 15 to 50 words (target: 20–45 words).
    - Prohibited generic openers: `"Great post"`, `"Love this"`, `"Amazing news"`, `"Great share"`, `"Well deserved"`, `"Congratulations"`, `"Exciting times ahead"` (unless followed immediately by original analysis).
    - Prohibited marketing: unprompted mentions of GrowSights or sales pitches.
    - Maximum 1 question, and only if naturally inviting conversation.

- [ ] **Task 3.4: Integrate Mode Selection in Drafter**
  - **Files:** [`src/drafter.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/drafter.py)
  - Update `GeminiDrafter` and `GroqDrafter` to take `mode: Literal["company", "personal"]` and load the corresponding system prompt.

---

### Phase 4: Prioritization Engine & Scheduler Orchestration

- [ ] **Task 4.1: Post Priority Classification & Skip Rule**
  - **Files:** [`src/drafter.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/drafter.py) or `src/evaluator.py`
  - Scoring criteria:
    - **HIGH**: Retail/category data, distribution/availability challenges, new retail partnerships, channel expansion, category shifts, launch lessons, commercial decisions.
    - **MEDIUM**: New listing, flavour or product launch with a distinctive angle; milestone with a real growth lesson.
    - **LOW**: Generic awards, event photos, repeated launch announcements, simple congratulations, posts with no meaningful business context.
  - Decision Logic:
    - For LOW: Immediate `SKIP` without generating a comment.
    - For MEDIUM: Generate only if a specific angle is identified; otherwise `SKIP`.
    - For HIGH: Always generate comment.

- [ ] **Task 4.2: Update Company Run Cycle**
  - **Files:** [`src/scheduler.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/scheduler.py)
  - For each post:
    - Check if account is in cooldown (`store.is_in_cooldown`). If yes, record as `action="COOLDOWN_SUPPRESSED"` and skip.
    - Retrieve recent comments on this account (`store.get_recent_comments_for_context`).
    - Call drafter with `mode="company"`.
    - If `DraftResult.action == "SKIP"`:
      - Record in `seen_posts` with `action="SKIPPED"`, `notified=False`.
      - Suppress Slack alert (keeps Slack signal high).
    - If `DraftResult.action == "COMMENT"`:
      - Build Slack notification and send.
      - Record in `seen_posts` (`notified=True`), `drafts`, and `engagement_log`.

- [ ] **Task 4.3: Update Personal Profile Run Cycle**
  - **Files:** [`src/profiles.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/profiles.py)
  - For each post from Apify:
    - Check cooldown for profile.
    - Retrieve recent comments context.
    - Call drafter with `mode="personal"`.
    - If `action == "SKIP"`: silently record in `seen_posts`.
    - If `action == "COMMENT"`: deliver Slack alert and record in `seen_posts`, `drafts`, and `engagement_log`.

---

### Phase 5: Slack Notification & Rich Card Redesign

- [ ] **Task 5.1: Redesign Slack Block Kit Message**
  - **Files:** [`src/notifier.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/notifier.py)
  - Format distinct cards based on commenter mode:
    - **Header**:
      - Company Mode: `🏢 *GrowSights Company Page* • Suggested Comment`
      - Personal Mode: `👤 *Personal Profile* • Suggested Comment`
    - **Metadata Line**: `*{target_name}* ({company_name}) • *Tier {icp_tier}* • {published_at}`
    - **Priority Badge**: `🔥 *HIGH Priority* — {priority_reason}` or `⚡ *MEDIUM Priority* — {priority_reason}`
    - **Post Preview**: `> {excerpt}`
    - **Suggested Comment Box**:
      ```mrkdwn
      💬 *Suggested Comment*
      > _"{comment_text}"_
      ```
    - **Context / History Note**: `ℹ️ Last commented on this target: 12 days ago` (or `First interaction with this target`)
    - **Action Button**: Primary button `View post on LinkedIn`.

- [ ] **Task 5.2: Safe Entity Escaping**
  - **Files:** [`src/notifier.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/src/notifier.py)
  - Ensure all fields (names, excerpt, comment text, priority reason) are HTML-escaped (`&`, `<`, `>`).

---

### Phase 6: Outcome Analytics & Review Tools

- [ ] **Task 6.1: Build Outcome Logging Script**
  - **Files:** `scripts/log_outcome.py` (New file)
  - Simple CLI to log metrics against posted comments:
    ```bash
    python scripts/log_outcome.py --post-id <post_id> --replies 2 --conversations 1 --visits 4
    ```
  - Updates `engagement_log` table.

- [ ] **Task 6.2: Build 2-Week & 4-Week Milestone Review Script**
  - **Files:** `scripts/review_metrics.py` (New file)
  - Calculates and displays:
    - Total posts evaluated vs skipped (skip rate %).
    - Replies per comment (Company Page vs Personal Profile).
    - Meaningful conversations started rate.
    - Tier A vs Tier B engagement comparison.

---

### Phase 7: Testing & Dry-Run Validation

- [ ] **Task 7.1: Unit & Integration Tests**
  - **Files:** [`tests/test_drafter.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/tests/test_drafter.py), [`tests/test_store.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/tests/test_store.py), [`tests/test_notifier.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/tests/test_notifier.py), [`tests/test_scheduler.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/tests/test_scheduler.py), [`tests/test_profiles.py`](file:///c:/Users/ts-geek-42/Desktop/projects/linkedin-watcher/tests/test_profiles.py)
  - Verify single-comment output and `SKIP` detection.
  - Verify cooldown suppression and recent comment history queries.
  - Verify Slack block structure for both Company and Personal modes.
  - Run full test suite with `uv run pytest`.

- [ ] **Task 7.2: End-to-End Dry-Run**
  - Execute `uv run python -m src.main --once --dry-run`
  - Verify terminal output demonstrates priority classification, cooldown checks, and correctly formatted Slack payload.
