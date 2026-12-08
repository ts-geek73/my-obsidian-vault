# Execution Plan: Comment Quality, Leak Prevention, Token Optimization & Deterministic Priority

Status: **Active / Planned**
Created: `2026-12-01`
Inputs reviewed:
- [prod-watcher-Dec01.db](../../../data/server-logs/prod-watcher-Dec01.db) (39 Slack-notified posts from `2026-11-30` to `2026-12-01 IST`)
- [docs/sample-comment.md](../../sample-comment.md) (22 sample rows across Company, Riddhi, Sambhav, Vitrag)
- Current runtime code: [src/drafter.py](../../../src/drafter.py), [src/parsing.py](../../../src/parsing.py), [src/scheduler.py](../../../src/scheduler.py), [src/profiles.py](../../../src/profiles.py), [src/store.py](../../../src/store.py), [src/notifier.py](../../../src/notifier.py), [config/prompts/personal_profile.yml](../../../config/prompts/personal_profile.yml), [config/prompts/company_page.yml](../../../config/prompts/company_page.yml)
- External benchmarks reviewed:
  - Social Media Examiner — *How to Use AI on LinkedIn While Sounding Human* (`socialmediaexaminer.com/how-to-use-ai-on-linkedin-while-sounding-human/`)
  - Fortune (Oct 2026) — *AI Slop, Marketing & Ghostwriting* (`fortune.com/2026/10/06/ai-slop-marketing-ghostwriter-copy/`)
  - G2 AI Blueprint — *Humanized LinkedIn Ghostwriter* (`ai.g2.com/blueprint/UO38jZ0oz0Bs9kY`)
- Local skill reference: `~/.gemini/config/skills/humanizer/SKILL.md`

---

## 1. Audited Patterns That Look LLM-Generated (From Live DB & Samples)

1. **`"Honestly,"` / `"Genuinely,"` opener spam:** ~26 of 39 recent comments start with `"Honestly,"` and 3 start with `"Genuinely,"` (**29/39 total**).
2. **`"[X] feels like [Y]"` formula:** Repeats across personal and company comments (`"feels like the perfect mix"`, `"feels like the right partnership"`, `"feels like a fresh invitation"`, `"feels like the fun part"`).
3. **Recycled prompt stock phrases:** `"the fun part, the messy bit"`, `"weekend rush"` / `"Saturday rush"`, `"keeping shelves stocked"`, `"wild rush"`, `"must've been a [wild/crazy/whirlwind]"`, `"opens doors"`, `"amplify each other's"`, `"complementary brand collaborations"`, `"a massive win"`, `"no small feat"`, `"Kudos"`.
4. **Company Option 1 single-formula joke:** Every company Option 1 in [docs/sample-comment.md](../../sample-comment.md) and `prod-watcher-Dec01.db` follows `[quip] – guess [punchline] <emoji>` (`"– guess the shelves will be just as crowded..."`, `"– guess the tea's finally steeping..."`, `"– guess we'll all be moving faster..."`).
5. **Uniform 1-sentence rhythm:** Almost every comment is ~18–26 words, 1 sentence, `[gerund observation] + [praise/metaphor] + [comma/dash add-on]`, with zero short 5–10 word reactions or genuine questions.
6. **Typographic AI punctuation:** Non-breaking hyphens (`‑`, `U+2011` in `shelf‑stock`, `stock‑rush`, `click‑worthy`, `mini‑mart`, `high‑street`), en-dashes (`–`, `U+2013`), and curly apostrophes (`’`) mixed with straight quotes instead of normal ASCII `-` and `'`.
7. **Assumed hardship / fake insider tone:** Presumes warehouse chaos or weekend stock-outs (`"juggling deliveries"`, `"backstage scramble"`, `"crazy inventory sprint"`) even when the post is about hypermarket share dipping or a store opening.
8. **Cross-profile overlap ([docs/sample-comment.md](../../sample-comment.md)):** Riddhi, Sambhav, and Vitrag comment on the same 5 Skinny Food Co posts with repetitive `"seeing those..."` openings.

---

## 2. Root Causes in the Current Agent Code & Prompts

1. **Prompt injects repetitive clichés ([config/prompts/personal_profile.yml](../../../config/prompts/personal_profile.yml#L41-L67)):**
   - Explicitly feeds `"Honestly,"`, `"Genuinely,"`, `"the fun part, the messy bit"`, `"Saturday rush"`, `"Complementary brands"`, and `"open doors"` as examples, while banning `"It's"`, `"This is"`, `"What a"`, etc. — pushing the LLM onto `"Honestly,"` on ~67% of outputs.
   - Prompt bans `"the fun part is"` (with `"is"`), so `"the fun part, the messy bit"` slips through unchanged.
2. **Inline `SUGGESTED_PROFILE: Riddhi.` leak ([src/drafter.py](../../../src/drafter.py#L487-L617)):**
   - `get_system_prompt()` appends `"You MUST set SUGGESTED_PROFILE: {voice}."` into Call 2's system prompt even though Call 1 triage already assigns it.
   - `_parse_comment_response()` only strips `SUGGESTED_PROFILE:` when it starts on its own line, so inline `...stocked. SUGGESTED_PROFILE: Riddhi.` (seen in rows `#12` `jemimahouse` and `#24` `james-hickson-37b521185`) passes into Slack and passes `validate_comment()`.
3. **Weak mechanical validator ([src/drafter.py](../../../src/drafter.py#L137-L249)):**
   - `_BANNED_PHRASES` does not block `"Honestly,"`, `"Genuinely,"`, `"feels like"`, `"opens doors"`, `"weekend rush"`, `"must've been"`, `"kudos"`, `"no small feat"`, or `"complementary"`.
   - Checks only em-dash `"—"` (`U+2014`), missing en-dash `"–"` (`U+2013`) and non-breaking hyphen `"‑"` (`U+2011`).
4. **400-char post truncation causes guessing ([src/parsing.py](../../../src/parsing.py#L16)):**
   - `EXCERPT_MAX_CHARS = 400` cuts 34 of 39 recent posts mid-sentence before Call 1/Call 2 sees them.
   - *Verified against DB:* `"7x yogurt growth"` (`#22`) and `"40k packs / 130 Asda"` (`#31`) **were** in the 400-char excerpt, whereas `"plush-themed seats"` (`#20` Jellycat) was **not** in the excerpt and was guessed after the cutoff.
5. **`FAILURE_TEXT` sent to Slack & saved in `engagement_log` ([src/scheduler.py](../../../src/scheduler.py#L154-L238), [src/profiles.py](../../../src/profiles.py#L314-L320)):**
   - When drafting fails (e.g., `xoxo-soda` `#2`), `_(drafting failed — comment manually)_` is still sent as the Slack comment text and stored in `engagement_log.comment_text`.
6. **Company Option 2 (`COMMENT_B`) not persisted in SQLite ([src/scheduler.py](../../../src/scheduler.py#L229-L231)):**
   - Only Option 1 is written to `drafts` and `engagement_log` (Google Sheets gets both; SQLite does not).
7. **Inconsistent LLM-chosen priority & category mismatches ([docs/sample-comment.md](../../sample-comment.md#L10-L22)):**
   - Same Tesco post got `MEDIUM` (Riddhi), `HIGH` (Sambhav), `MEDIUM` (Vitrag); same Morrisons syrups post got `HIGH / MEDIUM / HIGH`; a consumer giveaway (`🚨 GIVEAWAY TIME 🚨`) scored `HIGH` because `"470 stores"` appeared in text.
   - French hypermarket share dip (`#17`) was filed under `Retail Distribution & Expansion`; Reddit lunch chatter (`#18`) was filed under `Founder Journey`.
8. **Missing `commenter_profile` on pre-deploy rows (`#31–#39`) & model logging gap:**
   - Rows `#31–#39` pre-dated the Nov 30 sticky-profile deploy (`18:26 IST` onward), and `result.suggested_profile or voice or ""` can still leave `commenter_profile` empty if triage omits `SUGGESTED_PROFILE`.
   - `scheduler.py:230` and `profiles.py:312` log `settings.ai_provider` instead of the actual provider/model that won after `FailoverDrafter` failover.
9. **Already fixed (verified in repo):**
   - Trailing `.` after emoji (`🍇🚀.`, `☕🚀.`) from `strip_curious_clause()` is fixed, and `validate_comment()` now allows trailing emojis on Gen-Z (`company` Option 1) while rejecting them on professional comments (`company` Option 2 and `personal`).

---

## 3. LinkedIn Top-User Humanization Playbook (From 3 Industry Benchmarks)

Synthesizing **Social Media Examiner**, **Fortune (AI Slop / Ghostwriting)**, and **G2 AI Blueprint (`UO38jZ0oz0Bs9kY`)** into actionable rules for `linkedin-watcher`:

### 3.1 Core Philosophy: "AI for Framework, Human for Friction"
- **Why LinkedIn penalizes AI slop (SME & Fortune):** Feeds and buyers actively ignore or flag generic AI comments (*"Great insight!"*, *"Exciting milestone!"*, summary-plus-platitude replies). Automated-sounding replies hurt brand trust faster than not commenting at all.
- **Voice Systems over one-shot prompts (Fortune & G2 Blueprint):** Top ghostwriters do not describe tone with adjectives (*"be warm and observant"*). They maintain **per-person voice cards** built from 3–5 real comments actually written by that person (`Riddhi`, `Vitrag`, `Sambhav`), paired with a strict **AI-tell banlist** enforced outside the prompt.
- **Stance / Angle first (SME):** Never ask an LLM to *"write a nice comment."* Have Call 1 pick the exact **post angle/hook**, and tell Call 2 to respond to **one concrete detail** with a clear peer reaction—never a recap of the whole post.

### 3.2 Concrete Writing Instructions for the LLM
1. **Skip the summary & greeting-card praise:**
   - Bad: *"Seeing Citizens of Soil launch in the US is exciting and shows great momentum."*
   - Good: *"US olive oil shelves are brutal to crack—landing there as a UK B Corp is no small move."*
2. **Anchor to 1 real detail from the post (and never invent missing ones):**
   - Pick **one** specific SKU, retailer, pack count, aisle decision, or timeline stated in the post. Never guess warehouse stress, stock-outs, or behind-the-scenes effort unless the author mentioned it.
3. **Kill all 40+ AI vocabulary & structural tells (enforced in code, not wasted prompt tokens):**
   - **Filler openers:** `"Honestly,"`, `"Genuinely,"`, `"Truly,"`, `"Absolutely,"`, `"That's awesome"`, `"Love this"`, `"Great post"`, `"Great share"`, `"Kudos"`.
   - **AI contrast/pivot formulas:** `"Not just X, it's Y"`, `"[X] feels like [Y]"`, `"the fun part, the messy bit"`, `"X is impressive, but the real test is Y"`.
   - **AI buzzwords:** `delve`, `testament`, `beacon`, `game-changer`, `unlock`, `leverage`, `synergy`, `ecosystem`, `trajectory`, `nuanced`, `multifaceted`, `amplify`, `deliverables`, `landscape`, `double-down`, `elevate`, `seamless`, `robust`.
   - **Fake sales outreach:** `"opens doors"`, `"open doors"`, `"complementary brands"`, `"let's collaborate"`, `"brand partnerships"` (unless the post itself is explicitly announcing a co-branded partnership, and even then comment as a peer observer, not a seller).
   - **AI typography:** No em-dashes (`—`), no en-dashes (`–`), no non-breaking hyphens (`‑` U+2011), no smart/curly quotes mixed with ASCII.
4. **Rotate comment structure so 39 comments don't share one rhythm:**
   - Mix four natural LinkedIn comment shapes (explicitly steer away from `[Observation], [comma] + [but/while clause]` on every post):
     1. **Short direct reaction (6–12 words):** *"40k packs in 4 weeks across 130 stores is serious velocity."*
     2. **Specific retailer/category observation (1 sentence):** *"Putting beans in the meat aisle was a bold test—cool seeing it pay off in a national report."*
     3. **Parallel peer insight / trade-off (1–2 sentences):** *"B2B buyers are leaner than ever right now. Makes founder-led commercial calls even harder to replace."*
     4. **One natural peer question (no `"Curious how..."` / `"Wondering if..."`):** *"Did the sampling days move repeat rate after the launch week, or mostly initial trial?"*
5. **Write like a real person talking over coffee (not a press release):**
   - Use plain spoken contractions (`that's`, `didn't`, `won't`).
   - Treat the Slack card as a **90% draft**: when a human posts it on LinkedIn, swapping or adding **one real-world detail** (a store check, tasting note, or local phrasing) eliminates any remaining AI footprint.

---

## 4. Rate Limits, Hallucinations & Token Optimization (`Groq 8,000 TPM` Fix)

### 4.1 Why `429` Token Limits Hit (Measured Current Costs)
Measured directly from the current YAML files (`~4 chars/token`):

| Prompt File | Key | Chars | Words | Est. Tokens |
|---|---|---:|---:|---:|
| `personal_profile.yml` | `triage_system_prompt` | 1,057 | 150 | **~264 tok** |
| `personal_profile.yml` | `system_prompt` | 6,138 | 869 | **~1,534 tok** |
| `personal_profile.yml` | `retry_template` | 223 | 33 | **~56 tok** |
| `company_page.yml` | `triage_system_prompt` | 801 | 115 | **~200 tok** |
| `company_page.yml` | `system_prompt` | 3,146 | 475 | **~786 tok** |
| `company_page.yml` | `retry_template` | 438 | 72 | **~110 tok** |

**Why Groq's `8,000 TPM` limit gets exhausted in 2–3 posts:**
- In `personal` mode today, **1 single post without retries** costs:
  - Call 1 (Triage): `~264 (sys) + ~120 (post) + ~30 (out) ≈ 415 tok`
  - Call 2 (Drafting): `~1,534 (sys) + ~120 (post) + ~60 (out) ≈ 1,715 tok`
  - **Total = ~2,130 tokens/post** -> only **3.7 posts/minute** before hitting `429`.
- **1 validation retry** re-sends the full **~1,534-token** `system_prompt` + post + draft again (**~1,750 tokens**), meaning just **2 posts with 1–2 retries** (like `xoxo-soda` in `watcher_20261201_151847.log`) burn **>6,000–8,000 TPM**, causing `429` failover to Gemini (style drift) or `FAILURE_TEXT`.
- **Rate limits do NOT cause factual hallucination directly** — hallucinations happen because `EXCERPT_MAX_CHARS = 400` cuts off the post mid-thought while the prompt forces a specific observation.

### 4.2 Five Token Optimizations (50–65% Reduction Even With Longer Post Excerpts)
1. **Per-persona dynamic injection in Call 2 (saves ~350 tokens/call):**
   - Currently `personal_profile.yml` sends **all 3 personas (`Riddhi`, `Vitrag`, `Sambhav`)** in every Call 2 even though Call 1 already chose one.
   - Store each persona card in a `personas:` map in `personal_profile.yml` and inject **only the selected persona's card (~90–120 tokens)** into Call 2.
2. **Offload negative banlists from prompt prose to Python `validate_comment()` (saves ~450 tokens/call):**
   - Listing 40 banned AI phrases inside `system_prompt` costs ~250–450 input tokens on *every* API call (and often causes the model to focus on them or pick safe fallback words like `"Honestly,"`).
   - Keep only **5 positive rules + 2–3 real examples** in the prompt (~280 tokens), and enforce the 40+ AI-tell banlist locally in `validate_comment()` for **0 prompt tokens**.
3. **Strip hashtags/URLs/emoji spam *before* slicing `EXCERPT_MAX_CHARS = 900` (~225 tokens):**
   - Instead of `400` chars (often cut off by hashtag blocks) or `1,500+` raw chars, strip trailing hashtags and tracking URLs first, then slice to **`900` chars** (`~225 tokens`). That gives **2.25× more real post content** while saving net tokens overall!
4. **Expected Token Budget After Optimization:**
   - Call 1 (Triage): `~140 (sys) + ~225 (clean post) + ~35 (out) ≈ 400 tok`
   - Call 2 (Drafting, 1 persona): `~320 (sys + 1 persona card) + ~225 (clean post) + ~50 (out) ≈ 595 tok`
   - **Total = ~995 tokens/post** (**~53% reduction** vs `~2,130 tokens/post`, even with 2.25× longer post text!), doubling safe throughput under `8,000 TPM` to **~7–8 posts/minute**.
5. **Proactive TPM-aware pacing (`src/drafter.py`):**
   - `GroqDrafter` already parses `x-ratelimit-remaining-tokens` (`rem_tok`) and `x-ratelimit-reset-tokens` (`reset_tok`). Add a pre-emptive pause (`sleep(min(reset_tok + 0.5, 15.0))`) whenever `last_rem_tok < 1500` so batches don't slam into `429` and burn retry cooldowns.

---

## 5. Optimized Prompt Designs (Ready to Apply in `config/prompts/`)

> Note: Implementing these prompts requires updating `get_system_prompt()` / `_execute_triage()` in `src/drafter.py` (for per-persona injection + deterministic priority flags) and updating `tests/test_prompt_config.py` assertions.

### 5.1 Optimized `config/prompts/personal_profile.yml` (~140 tok triage / ~320 tok per-persona Call 2)

```yaml
max_output_tokens: 140
triage_max_tokens: 120

triage_system_prompt: |
  Classify UK FMCG/retail LinkedIn posts for executive commenting.
  Output ONLY these 6 lines:
  CATEGORY: Retail Distribution & Expansion | On-Shelf Availability & Operations | Rate of Sale & Repeat Demand | Pricing & Promotional Economics | Founder Journey & Category Lessons | Commercial Partnerships & Collaborations | Routine Update / Non-Commercial
  SUGGESTED_PROFILE: Riddhi | Vitrag | Sambhav
  IS_GIVEAWAY: YES | NO
  IS_ROUTINE: YES | NO
  RETAIL_SCOPE: NATIONAL | REGIONAL | SINGLE_VENUE | NONE
  ANGLE: <1 short phrase: the single concrete detail/hook to react to, or SKIP>

system_prompt: |
  Write 1 natural LinkedIn comment (1-2 sentences, 10-25 words) responding to ONE concrete detail in the post.

  RULES:
  - Sound like a real peer speaking over coffee; use contractions (that's, didn't, won't).
  - Never invent numbers, retailers, or behind-the-scenes struggles not stated in the post.
  - Never start with "Honestly", "Genuinely", "Great", "Love this", "What a", "It's", "This is".
  - Never pitch services, partnerships, or collaborations. Never use "feels like", "opens doors", "the fun part", "the messy bit", "weekend rush".
  - ASCII punctuation only (no em/en-dashes, no curly hyphens). 0 emojis, 0 hashtags. End in . or ?.
  - Output ONLY: COMMENT: <text> (or SKIP -- no useful angle).

  {persona_card}

personas:
  Riddhi: |
    VOICE: Riddhi (Retail ops & shelf execution). Direct, practical, zero fluff.
    STYLES (vary structure):
    - "40k packs in 4 weeks across 130 stores is serious velocity."
    - "Putting beans in the meat aisle was a bold test. Cool seeing it pay off in a national report."
    - "Did the sampling days lift repeat rate the week after, or mostly launch-week trial?"
  Vitrag: |
    VOICE: Vitrag (Shopper behaviour, pricing & repeat demand). Sharp commercial observer.
    STYLES (vary structure):
    - "Shoppers chase the Black Friday drop and disappear once prices normalize. Hard to build a habit on promos."
    - "Trimming buyer teams leaves less time per pitch, so shelf stand-out has to work twice as hard."
    - "Zero-sugar syrups winning repeat buys in Tesco shows it's moved past a novelty."
  Sambhav: |
    VOICE: Sambhav (Brand growth, channel expansion & category deals). Peer observer, never salesy.
    STYLES (vary structure):
    - "BA First Class puts Vidrate in front of travelers right when hydration actually matters."
    - "Taking a UK oat crisp brand into Malta tests whether the flavour travels beyond home shoppers."
    - "Smart move pairing a legacy retail icon with a streetwear label for that M&S drop."

retry_template: |
  Fix these rule errors in your draft: {violations}
  Previous draft: {draft}
  Rewrite (1-2 sentences, 10-25 words, ASCII, end in . or ?):
  COMMENT: <text>
```

### 5.2 Optimized `config/prompts/company_page.yml` (~130 tok triage / ~390 tok Call 2)

```yaml
max_output_tokens: 180
triage_max_tokens: 110

triage_system_prompt: |
  Classify UK retail/FMCG company LinkedIn posts for GrowSights.
  Output ONLY these 5 lines:
  CATEGORY: Retail Distribution & Listings | Shelf Availability & Execution | Shopper Behaviour & Insights | Rate of Sale & Commercial Performance | Product Innovation & Launch | Routine Update / Non-Commercial
  IS_GIVEAWAY: YES | NO
  IS_ROUTINE: YES | NO
  RETAIL_SCOPE: NATIONAL | REGIONAL | SINGLE_VENUE | NONE
  ANGLE: <1 short phrase: single concrete detail to react to, or SKIP>

system_prompt: |
  Write TWO distinct LinkedIn comments for GrowSights (1-2 sentences, max 30 words each) reacting to ONE concrete detail in the post:
  - Option 1 (Gen-Z / Playful): Witty, punchy, clever; 0-2 emojis allowed; may end in ., ?, or trailing emoji. Vary structure (never repeat "X - guess Y").
  - Option 2 (Clear & Professional): Commercially sharp observation on rate of sale, shelf execution, or trial vs repeat; 0 emojis, 0 hashtags; must end strictly in . or ?.

  RULES:
  - Cite only details stated in the post. Never invent facts or struggles.
  - Never use "Honestly", "Genuinely", "feels like", "opens doors", "Great post", "Curious how", or em/en-dashes.
  - ASCII hyphens and quotes only. Output ONLY:
  COMMENT: <Option 1>
  COMMENT_B: <Option 2>

retry_template: |
  Fix these errors: {violations}
  Option 1: {draft}
  Option 2: {draft_b}
  Rewrite both (1-2 sentences, <=30 words each; Option 1 may end in ., ?, or emoji; Option 2 must end in . or ? with 0 emojis):
  COMMENT: <Option 1>
  COMMENT_B: <Option 2>
```

---

## 6. Phased Engineering Plan

### Phase 1 (P0) — Leak Prevention, Fail-Safe State & Auditability
1. **Eliminate `SUGGESTED_PROFILE:` leaks (`src/drafter.py`):**
   - Remove `"You MUST set SUGGESTED_PROFILE: {voice}."` from Call 2 in `get_system_prompt()`.
   - Strip inline control tags (`SUGGESTED_PROFILE: ...`, `PRIORITY: ...`, `CATEGORY: ...`, `ANGLE: ...`, `OPTION_1: ...`, `OPTION_2: ...`) anywhere in parsed comment text inside `_parse_comment_response()`.
   - Hard-reject drafts containing control-tag tokens in `validate_comment()`.
2. **Handle `FAILURE_TEXT` cleanly without violating `LLM-4` (`src/notifier.py`, `src/scheduler.py`, `src/profiles.py`, `src/store.py`):**
   - Keep Slack post alerts when drafting fails (`LLM-4`), but render a clean `"Needs manual comment"` status note instead of a copyable comment block.
   - Store `comment_text=""` and `draft_status="NEEDS_MANUAL"` (`DB-3` additive column) in `engagement_log` instead of saving `FAILURE_TEXT` as a comment.
3. **Guarantee persona assignment (`src/drafter.py`, `src/profiles.py`):**
   - Validate `suggested_profile` against `("Riddhi", "Vitrag", "Sambhav")` in `personal` triage; retry or deterministically assign fallback rather than persisting `""`.
4. **Persist Company Option 2 & winning model (`src/drafter.py`, `src/scheduler.py`, `src/profiles.py`, `src/store.py`):**
   - Expose `model_used` on `DraftResult` from `FailoverDrafter`.
   - Persist both Option 1 (`COMMENT`) and Option 2 (`COMMENT_B`) in `drafts` (`DB-3` additive).

### Phase 2 (P1) — Token Optimization & Mechanical Humanization
1. **Apply the optimized prompts & per-persona injection (`config/prompts/*.yml`, `src/drafter.py`, `src/parsing.py`):**
   - Inject only the single chosen `persona_card` in Call 2 (`~1,534 -> ~320` system tokens).
   - Strip hashtags/URLs before slicing `EXCERPT_MAX_CHARS = 900`.
   - Add proactive TPM pacing in `GroqDrafter` when `last_rem_tok < 1500`.
2. **Enforce the 40+ AI-tell & ASCII banlist in `validate_comment()` (`src/drafter.py`):**
   - Normalize `U+2011` (`‑`) -> `-` and curly quotes (`’`/`“`/`”`) -> ASCII; reject en-dash (`–`) alongside em-dash (`—`).
   - Block filler openers (`"honestly,"`, `"genuinely,"`), `"feels like"`, `"not just "`, `"opens doors"`, `"open doors"`, `"the fun part"`, `"the messy bit"`, `"weekend rush"`, `"saturday rush"`, `"must've been"`, `"no small feat"`, `"massive win"`, `"kudos"`, `"complementary"`, plus AI buzzwords (`delve`, `testament`, `game-changer`, `unlock`, `leverage`, `synergy`, `ecosystem`, `trajectory`, `nuanced`, `multifaceted`, `amplify`, `deliverables`, `double-down`, `elevate`, `seamless`, `robust`).
   - Pass the last 5 recent comment openers from the current batch/DB into Call 2 so consecutive comments never share an opener.

### Phase 3 (P2) — Deterministic Priority & Category Rules
1. **Compute `priority` in Python (`src/drafter.py` + `config/` YAML):**
   - Call 1 outputs constrained `CATEGORY` + `IS_GIVEAWAY` + `IS_ROUTINE` + `RETAIL_SCOPE`.
   - `compute_priority()` enforces:
     - `LOW` (auto-skip): `IS_GIVEAWAY == YES`, `IS_ROUTINE == YES`, or `Routine Update / Non-Commercial`.
     - `HIGH`: `icp_tier == "A"` with listing/rate-of-sale category, or `RETAIL_SCOPE == NATIONAL`.
     - `MEDIUM`: Regional listings, new SKUs/flavours, packaging/commercial commentary, `Tier B/C` expansions.
2. **Cache `(priority, category)` per normalized post URL/ID (`src/store.py`):**
   - Guarantees identical priority across personas for the same post.

---

## 7. Open Decision Before Editing Company Option 1

- **Company Page Option 1 Tone:**
  - **Option A (Keep Dual-Tone — recommended per prior decision):** Keep **Option 1 (Gen-Z / Playful, trailing emoji allowed)** + **Option 2 (Clear & Professional, 0 emojis)**, using the optimized `company_page.yml` above to eliminate `"– guess ..."` repetition.
  - **Option B (Professional-Only):** Switch Option 1 to factual/professional with no jokes.

---

## 8. Verification Plan

1. Update unit tests in `tests/test_drafter.py`, `tests/test_prompt_config.py`, `tests/test_store.py`, and `tests/test_profiles.py` for:
   - Inline `SUGGESTED_PROFILE:` stripping & hard rejection,
   - Per-persona prompt assembly & token budget ceiling (`<= 500` tokens for Call 2 system prompt),
   - Expanded 40+ AI-tell banlist & ASCII normalization (`\u2011`, `\u2013`, curly quotes),
   - `EXCERPT_MAX_CHARS = 900` clean slicing (hashtags stripped first),
   - Deterministic `compute_priority()` (including giveaways returning `LOW`/skip & URL-cached consistency),
   - `DB-3` additive columns (`draft_status`, Option 2 persistence, `model_used` tracking).
2. Run:
   ```bash
   .venv/bin/python -m pytest -q
   .venv/bin/python -m scripts.check_harness
   ```
