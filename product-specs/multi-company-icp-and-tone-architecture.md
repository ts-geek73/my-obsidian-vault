# Multi-Company Architecture: Separate ICP Lists & Custom Comment Tones

## 1. Overview & Objectives

Currently, `linkedin-watcher` evaluates posts and drafts comments primarily as **GrowSights (Company Page)** or personal profiles (Riddhi / Vitrag) targeting FMCG/retail brands.

This specification outlines the architecture required to support **multiple companies** (e.g., GrowSights, Techstaunch, and future brands) within the same watcher instance, where each company has:
1. **Its own isolated ICP target list** (independent polling schedules and target tiers).
2. **Its own commenting persona & tone** (custom prompt, tone rules, and few-shot examples).
3. **Dedicated Slack card formatting & user mentions** (`[<Company> Company Page]` badge and company-specific tags).
4. **Independent notification channels** (dedicated Slack webhooks per company).
5. **Isolated deduplication and cooldown tracking** (one company commenting on an ICP brand does not suppress another company's interaction).

---

## 2. Core Architectural Pillars

### Pillar A: Declarative Configuration (`config/`)

#### 1. Company Definitions (`config/companies.yml`)
Introduce a top-level manifest defining registered companies:

```yaml
companies:
  - id: growsights
    display_name: "GrowSights"
    badge_icon: "🏢"
    accounts_file: "config/accounts_growsights.yml"
    prompt_file: "config/prompts/growsights_page.yml"
    slack_webhook_env: "SLACK_WEBHOOK_URL_GROWSIGHTS"
    owner_slack_id_env: "SLACK_USER_ID_GROWSIGHTS"
    default_cooldown_days: 7

  - id: techstaunch
    display_name: "Techstaunch"
    badge_icon: "🚀"
    accounts_file: "config/accounts_techstaunch.yml"
    prompt_file: "config/prompts/techstaunch_page.yml"
    slack_webhook_env: "SLACK_WEBHOOK_URL_TECHSTAUNCH"
    owner_slack_id_env: "SLACK_USER_ID_TECHSTAUNCH"
    default_cooldown_days: 7
```

#### 2. Isolated ICP Lists
Keep separate YAML files per company:
* `config/accounts_growsights.yml` (FMCG, retail brands, grocery suppliers).
* `config/accounts_techstaunch.yml` (B2B SaaS, dev tools, cloud platforms, agencies).

---

### Pillar B: Custom Tone & Prompt Engine (`config/prompts/`)

Each company receives a bespoke prompt with tailored tone rules, persona, and few-shot examples:

#### Example: `config/prompts/techstaunch_page.yml`
```yaml
system_prompt: |
  You evaluate LinkedIn posts and draft comments as Techstaunch (Company Page), a high-growth software engineering and technology consulting firm specializing in scalable cloud architectures, AI systems, and modern product engineering.

  GOAL
  Build peer credibility, developer community respect, and founder visibility across tech and engineering ecosystems.

  HARD-CODED TONE & WRITING RULES
  1. Voice: Pragmatic, tech-savvy, witty, insightful, and constructively direct.
  2. Length: Exactly 2 short sentences (1-2 lines, strictly under 35 words).
  3. Tone Archetypes:
     - The Engineering Pragmatist: "Clean architecture on paper is easy, surviving peak production traffic is where the real architecture happens."
     - Witty Developer Culture: "BRB, adding this library to our tech stack evaluation purely for benchmarking reasons."
     - Scalability Reality Check: "Shipping the feature in a sprint is fun. Dealing with data migration lock-in 6 months later is the real boss battle."
  4. Never use corporate fluff ("Great share", "Kudos to the team", "Fascinating insights").
  5. Never pitch sales directly.
```

---

### Pillar C: Dynamic Drafter Routing (`src/drafter.py`)

Update `Drafter.draft()` to resolve the company prompt dynamically rather than relying on hardcoded file paths:

```python
@dataclass(frozen=True)
class CompanyConfig:
    id: str
    display_name: str
    prompt_path: Path
    webhook_url: str
    slack_user_ids: tuple[str, ...]

class Drafter(Protocol):
    def draft(
        self,
        post: Post,
        mode: Literal["company", "personal"] = "company",
        company_id: str = "growsights",
        recent_comments: list[str] | None = None,
        voice: str | None = None,
    ) -> DraftResult: ...
```

---

### Pillar D: Slack Notification & Badge Customization (`src/notifier.py`)

1. **Badge Parameterization**:
   ```python
   def build_comment_blocks(
       post: Post,
       *,
       comment: str,
       company_display_name: str = "GrowSights",
       badge_icon: str = "🏢",
       mention: str = "<!channel>",
       ...
   ) -> list[dict]:
       if commenter_mode == "company":
           badge = f"{badge_icon} *[{company_display_name} Company Page]*"
   ```

2. **Mention Resolution**:
   `resolve_comment_mention` checks the company-specific env var:
   * Techstaunch ➔ reads `SLACK_USER_ID_TECHSTAUNCH`
   * GrowSights ➔ reads `SLACK_USER_ID_GROWSIGHTS`
   * Riddhi (personal profile) ➔ reads `SLACK_USER_ID_RIDDHI`
   * Fallback ➔ `<!channel>`

3. **Multi-Webhook Support**:
   Posts for Techstaunch route to `SLACK_WEBHOOK_URL_TECHSTAUNCH` (or fall back to `SLACK_WEBHOOK_URL`).

---

### Pillar E: SQLite Cooldown & Deduplication Isolation (`src/store.py`)

#### Schema Migration (Additive — Rule DB-3)
Currently, `seen_posts` indexes `post_id`. If two companies track the same industry leader or ecosystem brand, each company needs its own interaction record:

1. Add column `company_id TEXT DEFAULT 'growsights'`.
2. Composite index:
   ```sql
   CREATE INDEX IF NOT EXISTS idx_seen_posts_company_slug 
   ON seen_posts (company_id, account_slug, published_at);
   ```
3. Cooldown queries parameterize by company:
   ```sql
   SELECT MAX(notified_at) FROM seen_posts 
   WHERE company_id = ? AND account_slug = ? AND action = 'NOTIFIED'
   ```

---

## 3. Implementation Phasing Plan

| Phase | Description | Key Deliverables |
| :--- | :--- | :--- |
| **Phase 1: Config & Prompts** | Create declarative loader for multiple company manifests and prompt templates. | `config/companies.yml`, `config/prompts/<company>_page.yml`, `src/config.py` updates. |
| **Phase 2: Database Layer** | Add `company_id` column to SQLite tables (`seen_posts`, `health_records`). | Additive migration in `src/store.py`, unit tests in `tests/test_store.py`. |
| **Phase 3: Drafter & Prompts** | Parameterize `Drafter.draft()` with `company_id` to load company-specific tone and few-shots. | `src/drafter.py` dynamic resolution, prompt validation tests. |
| **Phase 4: Notifier & Slack** | Make card badge, mentions, and webhook routing dynamic per company. | `src/notifier.py` and `tests/test_notifier.py` coverage. |
| **Phase 5: Scheduler Loop** | Multi-company polling cycle in `src/scheduler.py`. | Iterates over each company's account list and executes isolated draft/cooldown cycles. |

---

## 4. Environment Variables Reference (.env)

```bash
# GrowSights (FMCG / Retail)
SLACK_WEBHOOK_URL_GROWSIGHTS="https://hooks.slack.com/services/..."
SLACK_USER_ID_GROWSIGHTS="U0CBYF790SX"

# Techstaunch (Software / Tech Consulting)
SLACK_WEBHOOK_URL_TECHSTAUNCH="https://hooks.slack.com/services/..."
SLACK_USER_ID_TECHSTAUNCH="U0C949K1TDG"

# Personal Profile Co-Owners
SLACK_USER_ID_RIDDHI="U0C949K1TDG,U0CBYF790SX"
```
