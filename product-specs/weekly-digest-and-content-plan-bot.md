# LinkedIn Weekly Digest and Content Plan Bot

## 1. Overview

Two parts, one Slack app, one SQLite database.

- Part 1: Automated weekly metrics digest. It runs with no human input and posts one message to a private Slack channel.
- Part 2: Weekly content-plan input. Owners enter their planned post count and topics in the Slack app (App Home). The plan feeds the "posts planned" figure in Part 1.

Accounts and owners:

| Account | Type | Owner |
|---|---|---|
| GrowSights | Company page | Surya |
| TechStaunch | Company page | Shrey |
| Riddhi's profile | Personal profile | Harsh |

Window: previous Monday 00:00 to Sunday 23:59 IST.

## 2. Functional Requirements

### 2.1 Part 1: Digest

| ID | Requirement |
|---|---|
| F1 | Run every Monday at a fixed IST time (default 09:00) via scheduler. |
| F2 | For each account, collect posts published in the previous Monday-Sunday window. |
| F3 | For each account, collect total reactions, comments and shares across those posts. |
| F4 | For each account, collect the follower total and compute net change against the previous Monday snapshot. |
| F5 | Identify the top post of the week (reactions + comments + shares) with its link and numbers. |
| F6 | Compare every figure against the previous week as a % change. If the previous value is 0, show "new" or "n/a". |
| F7 | Show posts published vs posts planned (from Part 2) when a plan exists, otherwise "plan: n/a". |
| F8 | Post one Slack message to the private channel: a one-line headline per account plus a short table per account. |
| F9 | Tag each owner on their own account block. |
| F10 | If data is missing or the fetch fails for an account, show "no data for X" in the message. Never omit the account. |
| F11 | Distinguish "fetch failed" from "zero posts this week". Zero posts is a valid result. |
| F12 | Save one snapshot row per account per week, plus one row per post, for charting and for the Friday wins and monthly retro. |
| F13 | Re-running for the same week updates the existing rows (idempotent). |

Headline format example: `GrowSights: 3 posts, 12 reactions, +18 followers`

### 2.2 Part 2: Weekly plan app

| ID | Requirement |
|---|---|
| F20 | The Slack app has a Home tab showing the current week's plan for all three accounts. |
| F21 | Each account block shows owner, planned post count, topics, and "Not submitted yet" if empty. |
| F22 | Only the account owner sees the "Set my plan" button on their block. |
| F23 | The button opens a modal with: planned post count (required, integer, 0 or more) and topics (optional, one per line). |
| F24 | Saving stores the plan keyed by (week_start, account), and updates if resubmitted. |
| F25 | After a save, the Home tabs of all owners refresh. |
| F26 | Monday 09:00 IST: the bot DMs each owner asking them to set the plan. |
| F27 | Monday 15:00 IST: nudge DM to owners who haven't submitted. |
| F28 | Harsh gets an extra field or form for post ideas, blog topics and PR angles, stored separately. |
| F29 | Optional: per-post planned dates, with a daily 09:00 IST reminder "Today's planned post: topic" and Done/Skip buttons. |

### 2.3 Data capture (LinkedIn)

| ID | Requirement |
|---|---|
| F30 | Pages (GrowSights, TechStaunch): use the LinkedIn Community Management API if approved, otherwise Apify or manual CSV export from page analytics. |
| F31 | Riddhi's profile: use Apify (no official API for personal analytics), with a manual export from Harsh as fallback. |
| F32 | Derive the post publish time from the activity URN (`ms = id >> 22`) when only a relative time is returned. |
| F33 | Re-fetch the previous week's posts each run so both weeks are compared at a similar post age. |
| F34 | Retry a failed fetch once, then mark the account `no_data` with a reason. |

## 3. Non-Functional Requirements

| Area | Requirement |
|---|---|
| Reliability | One account failing must not stop the others. The digest always posts. |
| Idempotency | Re-runs never create duplicate rows or duplicate Slack messages for the same week. |
| Timezone | All scheduling and week boundaries use Asia/Kolkata. Store timestamps as ISO 8601 with offset. |
| Security | Tokens only in environment variables or a secrets store. Never log them. Slack signing and Socket Mode handle request authenticity. |
| Access control | Only the owner can edit their own account plan. Enforce on the server, not only by hiding the button. |
| Privacy | Store only public engagement metrics and the owner's own planning input. |
| Performance | Full run for 3 accounts completes in under 5 minutes. Slack interactions (`ack`) respond within 3 seconds. |
| Observability | Structured logs per account per step. A failure alert to a Slack admin channel or DM. |
| Data retention | Keep weekly snapshots indefinitely (small data) for trend charts. |
| Portability | Runs in Docker Compose. SQLite in WAL mode on a mounted volume. |
| Maintainability | Source adapters (API, Apify, CSV) behind one interface. Config in YAML. Tests with pytest. |
| Compliance | Respect LinkedIn API terms. Scraping is limited to public data and depends on the Apify actor's terms. |
| Rate limits | Respect Slack and LinkedIn rate limits. Development-tier API limits are enough for 2 pages weekly. |

## 4. Architecture

```
APScheduler (IST)
  |-- Mon 09:00  -> plan reminder DMs (Part 2)
  |-- Mon 09:00+ -> digest job (Part 1)
  |-- Mon 15:00  -> nudge job (Part 2)
  |-- Daily 09:00 -> planned-date reminders (optional)

Digest job:
  sources (API / Apify / CSV) -> normalize -> SQLite snapshots
  -> compute WoW % -> read content_plan -> build Block Kit -> post to private channel

Slack app (Socket Mode):
  app_home_opened -> publish Home view
  button click    -> open modal
  modal submit    -> save plan -> refresh Home tabs
```

## 5. Data Model (SQLite)

```sql
CREATE TABLE content_plan (
  week_start TEXT, account TEXT, owner_id TEXT,
  planned_count INTEGER, topics TEXT, updated_at TEXT,
  PRIMARY KEY (week_start, account)
);

CREATE TABLE weekly_snapshot (
  week_start TEXT, account TEXT, owner_id TEXT,
  status TEXT,               -- ok | no_data
  status_reason TEXT,
  posts_planned INTEGER, posts_published INTEGER,
  reactions INTEGER, comments INTEGER, shares INTEGER,
  followers_total INTEGER, followers_net INTEGER,
  top_post_url TEXT, top_post_reactions INTEGER,
  top_post_comments INTEGER, top_post_shares INTEGER,
  wow_posts REAL, wow_reactions REAL, wow_comments REAL,
  wow_shares REAL, wow_followers REAL,
  captured_at TEXT,
  PRIMARY KEY (week_start, account)
);

CREATE TABLE post_snapshot (
  week_start TEXT, account TEXT, post_urn TEXT, url TEXT,
  published_at TEXT, post_type TEXT,
  reactions INTEGER, comments INTEGER, shares INTEGER,
  captured_at TEXT,
  PRIMARY KEY (post_urn, week_start)
);

CREATE TABLE marketing_ideas (        -- Harsh only
  week_start TEXT PRIMARY KEY,
  post_ideas TEXT, blog_topics TEXT, pr_angles TEXT, submitted_at TEXT
);

CREATE TABLE planned_post (            -- optional, per-date reminders
  week_start TEXT, account TEXT, planned_date TEXT,
  topic TEXT, status TEXT DEFAULT 'planned'  -- planned | done | skipped
);
```

Mirror `weekly_snapshot` to a Google Sheet for charts, or chart from SQLite.

## 6. Slack Side Settings

### 6.1 Create the app
1. Go to https://api.slack.com/apps and click **Create New App**, then **From scratch**.
2. Name it, for example "LinkedIn Watcher", and pick the workspace.

### 6.2 Basic information
- Add a name, description and icon.
- Note: the Signing Secret is not needed in Socket Mode, but keep it safe.

### 6.3 Socket Mode
1. Open **Settings > Socket Mode** and turn it **On**.
2. Generate an **App-Level Token** with scope `connections:write`.
3. Save it as `SLACK_APP_TOKEN` (starts with `xapp-`).

### 6.4 App Home
1. Open **Features > App Home**.
2. Turn **Home Tab** On.
3. Optional: turn **Messages Tab** On so owners can reply to the bot.

### 6.5 OAuth and permissions (Bot Token Scopes)

| Scope | Why |
|---|---|
| `chat:write` | Post the digest and DMs |
| `im:write` | Open DMs with owners |
| `users:read` | Resolve user names (optional) |
| `groups:read` | Look up the private channel (optional) |

### 6.6 Event subscriptions
1. Turn **Enable Events** On (works through Socket Mode, no public URL needed).
2. Subscribe to bot event: `app_home_opened`.

### 6.7 Interactivity
- Turn **Interactivity** On. With Socket Mode, no Request URL is needed. This enables the button and modal.

### 6.8 Install and tokens
1. Click **Install to Workspace** and approve (a workspace admin may need to approve).
2. Copy the **Bot User OAuth Token** and save it as `SLACK_BOT_TOKEN` (starts with `xoxb-`).

### 6.9 Private channel
1. Create the private channel, for example `#linkedin-weekly`.
2. In the channel, run `/invite @LinkedIn Watcher`. A bot cannot post to a private channel it hasn't been added to.
3. Copy the channel ID (channel details > bottom of the About tab). Save it as `SLACK_DIGEST_CHANNEL`.

### 6.10 Collect user IDs
- For each owner: profile > three dots > **Copy member ID**. Put them in config.

### 6.11 Reinstall rule
- Any scope or event change requires **Reinstall to Workspace**, otherwise it won't take effect.

## 7. LinkedIn Side Settings (pages)

1. Create a **new** developer app at the LinkedIn Developer Portal and associate it with one company page.
2. A page admin verifies the app via the Verify link.
3. Under **Products**, request the **Community Management API**. Use a dedicated app, since the request button is disabled for apps that already have other products.
4. Write a clear internal-reporting use case. If rejected, create a new app and re-apply.
5. After approval (Development tier), add the redirect URL and request scopes `r_organization_social`, `r_organization_admin`, `r_organization_followers`.
6. Run the OAuth flow once as the page admin. Store the access and refresh tokens, and add refresh logic.
7. Find each page's organization ID (`linkedin.com/company/<id>/admin/`), and use `urn:li:organization:<id>`.
8. Apply for Standard tier only if the Development tier limits become a problem.

For Riddhi's profile, use Apify (or manual export). This is outside the official API.

## 8. Configuration

`config.yaml`:
```yaml
timezone: Asia/Kolkata
digest_cron: "mon 09:15"
plan_reminder_cron: "mon 09:00"
nudge_cron: "mon 15:00"
accounts:
  - name: GrowSights
    type: page
    owner_slack_id: U_SURYA
    source: api          # api | apify | csv
    org_urn: "urn:li:organization:XXXX"
  - name: TechStaunch
    type: page
    owner_slack_id: U_SHREY
    source: api
    org_urn: "urn:li:organization:YYYY"
  - name: Riddhi profile
    type: profile
    owner_slack_id: U_HARSH
    source: apify
    profile_url: "https://www.linkedin.com/in/..."
```

`.env`:
```
SLACK_BOT_TOKEN=
SLACK_APP_TOKEN=
SLACK_DIGEST_CHANNEL=
LINKEDIN_CLIENT_ID=
LINKEDIN_CLIENT_SECRET=
LINKEDIN_REFRESH_TOKEN=
APIFY_TOKEN=
```

## 9. Implementation Plan

| Phase | Tasks | Output | Est. |
|---|---|---|---|
| 0. Setup | Create Slack app, channel, tokens (section 6). Start the LinkedIn API request (section 7) since approval takes time. Collect user IDs. | Working tokens, API request submitted | 0.5 day |
| 1. Plan app (Part 2) | SQLite `content_plan`. Home tab, modal, save handler, owner-only edit. Monday reminder and 15:00 nudge. Docker Compose service. | Owners can submit plans in Slack | 1-2 days |
| 2. Data adapters | Common `Source` interface returning posts and follower total. Apify adapter for all three first. Activity URN date decoding. Window filter. Failure handling returns `no_data`. | Normalized data per account | 2 days |
| 3. Snapshots and WoW | `weekly_snapshot` and `post_snapshot` writes, idempotent upserts. WoW calculation including zero-division handling. Re-fetch last week's posts. Top post. | Stored weekly rows | 1 day |
| 4. Digest message | Block Kit builder: headline, table, owner tags, "no data for X", planned vs published. Post to private channel. | Digest in Slack | 1 day |
| 5. LinkedIn API adapter | OAuth, token refresh, API source for the two pages with Apify fallback. Switch via config. | Official data for pages | 2 days (after approval) |
| 6. Trends | Mirror to Google Sheet or build a chart script. Friday wins and monthly retro queries. | Chartable history | 1 day |
| 7. Hardening | pytest for window logic, WoW, URN decode, failure paths. Logging and failure alerts. Dry-run mode that prints the digest without posting. | Tested release | 1-2 days |
| 8. Optional | Per-date reminders with Done/Skip. Harsh's ideas form. Edit plan mid-week. | Extras | 1-2 days |

Suggested order: build with Apify for all accounts first, then swap pages to the official API when approved.

## 10. Test Plan

- Window: posts at Sunday 23:59 and Monday 00:00 IST fall in the right weeks.
- WoW: previous value 0, negative change, missing previous week.
- URN decoding: known URN returns the expected timestamp.
- Failure: simulate one account failing, and confirm the digest still posts with "no data for X".
- Zero posts: shows 0 posts, not "no data".
- Idempotency: run twice for the same week, with no duplicate rows.
- Permissions: a non-owner cannot save another account's plan (server-side check).
- Slack: Home tab renders, modal saves, all Home tabs refresh.
- Dry-run: digest matches the expected Block Kit output.

## 11. Risks and Mitigations

| Risk | Mitigation |
|---|---|
| LinkedIn API request rejected or slow | Start with Apify, CSV export as fallback, re-apply with a new app |
| Scraper blocked or changes format | Adapter interface, retry once, `no_data` message, alert admin |
| Access token expiry | Refresh logic, alert before expiry |
| Reactions grow after the week ends | Re-fetch last week's posts, compare at similar age |
| Owners forget to submit plans | Monday nudge, "plan: n/a" fallback in digest |
| Bot cannot post to the private channel | Invite the bot to the channel |
| Scope change without reinstall | Reinstall to Workspace after any change |

## 12. Open Decisions

1. Digest time on Monday (09:15 suggested, so the Monday 09:00 plan reminder goes first).
2. Top post ranking: total engagement, or reactions only.
3. Whether per-post planned dates and daily reminders are in scope.
4. Where trends are charted: Google Sheet or a script.
5. Who receives failure alerts.
6. Whether Harsh's marketing-ideas form goes in the Home tab or a separate modal.

## 13. Definition of Done

- Digest posts every Monday to the private channel with all three accounts, each owner tagged.
- A failed account appears as "no data for X".
- Plans submitted in Slack appear as "planned" in the digest.
- Weekly snapshots are stored and queryable for trends.
- Setup is documented and runs with `docker compose up`.