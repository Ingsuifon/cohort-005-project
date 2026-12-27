# SuprSend against Cadence's notification service criteria

- Researched: 2026-12-27; ticket: https://github.com/Ingsuifon/cohort-005-project/issues/5

## Verdict

Conditional fit — no hard deal-breaker for Cadence's in-app, headless, zero-budget constraints.
Strongest reasons: (1) a documented headless client path (`@suprsend/web-sdk` / `@suprsend/react-core`) with list, unread count, mark read, pagination and Socket.IO realtime, fully separable from the prebuilt `@suprsend/react` UI; (2) arbitrary `distinct_id` with no email and per-user ES256 JWT browser auth minted by our Node server; (3) a first-class REST trigger API (`POST https://hub.suprsend.com/trigger/`) with idempotency keys and a 10k-notifications/mo free tier with no credit card.
Caveats, not deal-breakers: each notification content lives in a dashboard-defined workflow or template (no fully ad-hoc body); the free tier shows SuprSend branding on the in-app feed (likely moot for a self-rendered UI, unverified); tests must mock the vendor since the platform is SaaS-only on free; the company is seed-stage (~$3M raised, small team).

## Scorecard

| # | Criterion | Rating (Good / Partial / Bad / Unverified) | Note |
|---|---|---|---|
| 1 | Free tier | Good | 10k notifications/mo, no card, unlimited team members; SuprSend branding on in-app feed (removal = Essentials $100/mo annual) |
| 2 | In-app feed, headless | Good | Full CRUD documented headless in `@suprsend/web-sdk` + `@suprsend/react-core`; server REST `GET /v1/message/`, `PATCH /v1/bulk/message/` |
| 3 | Realtime | Good | Socket.IO connection from the browser, store-update emitter + badge count, no vendor UI needed |
| 4 | Subscriber identity | Good | Arbitrary `distinct_id` ("your database's user primary key"), email optional, fan-out via objects/lists |
| 5 | Trigger API | Good | First-class REST, idempotency keys (24h); content requires a dashboard workflow/template slug |
| 6 | Browser auth | Good | Server-minted ES256 JWT per distinct_id, `refreshUserToken` callback, clean user switching |
| 7 | SDKs | Good | Node SDK (MIT), headless React hooks (MIT), web SDK (MIT); raw `fetch` officially supported; bundle size unverified |
| 8 | Local dev / testing | Partial | Sandbox + Staging Test Mode workspaces exist but are cloud-only; no offline mode, vitest must mock HTTP |
| 9 | Data | Good | Delete-user API, S3 export, US/EU residency per workspace; only `distinct_id` is mandatory |
| 10 | Project health | Good | Docs + SDKs updated Dec 2026; alive and shipping; legacy `@suprsend/react-inbox` archived (EOL); seed-stage company (secondary) |

## 1. Free tier

- Plan names: Free, Essentials, Business, Enterprise. Free = $0/month, "10k Notifications/mo", "No Credit Card required", unlimited channels, unlimited team members, in-app feed **with SuprSend branding**. https://www.suprsend.com/pricing
- Branding removal is a paid feature: Essentials ($100/mo billed annually, $110 monthly) includes "In-app notification feed (SuprSend branding removed)". https://www.suprsend.com/pricing
- New accounts get a 30-day trial of premium features, then transition to the Free plan; pricing FAQ: "we provide a Sandbox for one month, where you can access all the features of the paid plans". https://www.suprsend.com/pricing
- Environments: every account starts with three default workspaces — Sandbox, Staging, Production — each with its own users, credentials and keys. https://docs.suprsend.com/docs/workspaces
- Sandbox is a trial workspace that **expires 30 days after signup**; Staging and Production remain for real builds. https://docs.suprsend.com/docs/quick-start-guide , https://docs.suprsend.com/docs/integrate-suprsend
- Seats: "Unlimited Team Members" on Free. https://www.suprsend.com/pricing
- Retention of in-app items: SuprSend "by default stores the message for 30 days, which can be customised as per your needs" (first-party blog, not the pricing page; whether custom retention is on Free is **unverified**). https://www.suprsend.com/post/11-reasons-to-use-in-app-inbox-notifications-in-your-product-communication-strategy
- Notifications are billed per user per channel; failed-by-SuprSend sends don't count; digests count as one; exceeding the free limit does not stop processing (they contact you). https://www.suprsend.com/pricing
- Card: not required on Free. https://www.suprsend.com/pricing

## 2. In-app feed, headless

- Headless is an explicitly supported path, in three layers:
  - `@suprsend/web-sdk` — framework-agnostic headless client: `suprSendClient.feeds.initialize()` returns a Feed client with `fetch()`, `fetchNextPage()`, `data` store, `markAsSeen/AsRead/AsUnread/AsArchived/AsInteracted`, `markAllAsRead()`, `markBulkAsSeen(ids)`, `resetBadgeCount()`, `changeActiveStore()`. "Integrate the SuprSend in-app feed in non-React JavaScript apps using headless SDK methods … and render a custom UI." https://docs.suprsend.com/docs/js-inapp-feed
  - `@suprsend/react-core` — headless React package: `SuprSendProvider`, `SuprSendFeedProvider`, `useFeedClient`, `useFeedData` hooks; docs say import from `@suprsend/react-core` instead of `@suprsend/react` if you don't use their inbuilt components. https://docs.suprsend.com/docs/react-sdk-headless-feed
  - `@suprsend/react` — the prebuilt UI (`Inbox` bell+popover, `NotificationFeed`). The React overview states "There are 2 ways … Drop-in components … Headless implementation … for use cases where you want to build UI/UX from scratch". So: prebuilt components and headless hooks are cleanly separable packages; Cadence installs `@suprsend/react-core` (or `@suprsend/web-sdk`) and never touches the UI. https://docs.suprsend.com/docs/react-inbox-integration
- What is NOT separable: the headless client still requires the SuprSend cloud (feed host + socket host are configurable via `IFeedOptions.host = { apiHost, socketHost }`, but there is no local server on Free). https://docs.suprsend.com/docs/js-inapp-feed
- Feed data shape includes `n_id`, `message`, `created_on`, `seen_on`, `read_on`, `archived`, `is_pinned`, `expiry`, tenant/store info and page info (`hasMore`) — everything Cadence's panel needs, with a documented `feed.store_update` emitter. https://github.com/suprsend/suprsend-web-sdk/blob/main/docs/inapp-feed.md
- Server-side REST equivalents: `GET https://hub.suprsend.com/v1/message/` (paginated by opaque `after`/`before` cursors, `limit` up to 1000, filter by `recipient_id[]`, `status[]` incl. `read`/`unread`/`archived`, `channel=inbox`) and `PATCH /v1/bulk/message/` with actions `seen`, `read`, `unread`, `archived`, `unarchived` (inbox-only for the last four). https://docs.suprsend.com/reference/list-messages , https://docs.suprsend.com/reference/bulk-update-messages
- Legacy `@suprsend/react-inbox` (HMAC `subscriber_id` auth) is End-of-Support; the current path is `@suprsend/react` / `@suprsend/react-core` with JWT. https://github.com/suprsend/suprsend-react-inbox

## 3. Realtime

- Mechanism: a Socket.IO connection from the browser — the official headless guide's React example calls `feedClient.initializeSocketConnection()` and comments "register for socketio connection for realtime updated in feed data". Updates arrive as `feed.store_update` emitter events ("on new notification or existing notification state updated"). https://github.com/suprsend/suprsend-web-sdk/blob/main/docs/inapp-feed.md
- Usable without vendor UI: yes — socket + emitter are part of the headless Feed client; badge/unread count comes from `feedData.meta` ("badge" = latest notifications count since last opened) and `resetBadgeCount()`. https://docs.suprsend.com/docs/js-inapp-feed
- Reachable straight from the browser: yes — the client authenticates with the workspace public API key plus the per-user JWT (see #6); `host.socketHost`/`apiHost` are overridable. `disconnectWhenHidden` defaults to true (disconnects after 1 min hidden, reconnects on visible). https://docs.suprsend.com/docs/js-inapp-feed , https://docs.suprsend.com/docs/client-authentication
- "The socket connection is what makes the feed update without a refresh." https://docs.suprsend.com/docs/add-a-channel

## 4. Subscriber identity

- Arbitrary ids: yes. `distinct_id` is a free-form string; official guidance: "Use a stable, unique identifier from your own system — typically your database's user primary key. Avoid email addresses or usernames". Cadence's `String(users.id)` is the intended pattern. https://docs.suprsend.com/docs/users
- Email: not required. The in-app inbox channel is provisioned automatically — "`$inbox` is generated by SuprSend and is ignored if passed"; "Inbox is already there — SuprSend adds it when the user is created, so you never pass it in a trigger". https://docs.suprsend.com/reference/create-update-users , https://docs.suprsend.com/docs/add-a-channel
- Caveat from the same docs: a trigger with only a `distinct_id` and no channels "fails because there's no way to reach the recipient" — except inbox, which always exists on the profile, so in-app-only sends work. https://docs.suprsend.com/docs/users
- Name/avatar: no dedicated `$name`/`$avatar` channel fields; `name` is a plain profile property (set inline or via `$set`), actors expose `$actor.name`/`$actor.avatar` to templates, and inbox notification payload JSON carries `title, body, action URL, avatar, custom fields` (template-configured). Avatar rendering is therefore template-side. https://docs.suprsend.com/docs/users , https://docs.suprsend.com/reference/edit-user-profile
- Fan-out: trigger recipients accept `{"object_type": "teams", "id": "finance"}` — notify an object and it fans out to its subscribers; Lists & Broadcasts are on the Free plan. Bulk trigger = array body on the same endpoint. https://docs.suprsend.com/docs/trigger-workflow , https://www.suprsend.com/pricing
- `distinct_id` is immutable; users are workspace-scoped; user merge API exists. https://docs.suprsend.com/docs/users

## 5. Trigger API

- First-class REST (not a fringe path): "If your backend or frontend is built in another language or you prefer direct integration, you can use the REST API." https://docs.suprsend.com/docs/developer/rest-api
- Shape: `POST https://hub.suprsend.com/trigger/`, header `Authorization: Bearer <API_KEY>` (API key from Developers → API Keys; the same host serves all workspaces — the credential selects the workspace). Body: `workflow` (slug), `recipients` (array of `distinct_id` strings or objects, up to 100 per call), `data` (template variables), optional `actor`, `tenant_id`. https://docs.suprsend.com/reference/trigger-workflow-api , https://docs.suprsend.com/docs/workspaces
- Templates versus ad-hoc: the `workflow` slug must exist on the SuprSend dashboard (designed in the visual editor). A "Dynamic Workflow Trigger" (`POST /{workspace_key}/trigger/`) builds a single-step workflow at trigger time but still requires a pre-created template slug. So content is always dashboard-defined; there is no fully ad-hoc inline body. https://docs.suprsend.com/reference/trigger-workflow-api , https://docs.suprsend.com/reference/dynamic-workflow-trigger
- Idempotency: `idempotency_key` (a.k.a. `$idempotency_key` in raw REST), any string ≤255 chars, deduplicates for 24 hours. https://docs.suprsend.com/reference/idempotent-requests , https://docs.suprsend.com/reference/trigger-workflow-api
- Rate limits: no published numeric limit on the trigger API — pricing FAQ describes "a generous fair limit on the number of requests" with outreach on anomalies. Documented exceptions: 100 recipients per trigger call; bulk user upsert documented at 1000 requests/second. A third-party profile (apis.io, unverified) repeats the 100/1000 numbers. https://www.suprsend.com/pricing , https://docs.suprsend.com/docs/node-create-user-profile
- Trigger response is 202 Accepted; verify execution via dashboard Logs or status webhooks (webhooks are outbound — no inbound listener needed by Cadence). https://docs.suprsend.com/reference/trigger-workflow-api

## 6. Browser auth

- Model: workspace **Public Key** (safe in the browser bundle) + per-user **signed user token**, mandatory when "Enhanced Security Mode" is on (recommended for Production; it "mandates signed user token … to be sent along with client requests"). https://docs.suprsend.com/docs/client-authentication
- Token: ES256 JWT signed by your backend with a **Signing Key** generated in the dashboard (shown once; stored as Base64 or PEM). Payload: `entity_type: 'subscriber'` (literal), `entity_id: <distinct_id>`, `iat`, `exp` (unix seconds; docs' example is `now + 3600`), optional `scope.tenant_id`. Any ES256 library works — Node `jsonwebtoken` is the documented example. https://docs.suprsend.com/docs/client-authentication , https://docs.suprsend.com/docs/add-a-channel
- "The signing key must never reach the browser. Anything holding it can mint a token for any user and read their inbox." Only the server holds it. https://docs.suprsend.com/docs/add-a-channel
- Expiry handling: client SDKs accept a `refreshUserToken` callback invoked before expiry to fetch a fresh token from your server. https://docs.suprsend.com/docs/client-authentication
- Switching users in one browser: `suprSendClient.identify(distinctId, userToken)` re-authenticates; `suprSendClient.reset()` logs out and "remove[s] all feedClient instances"; the React `SuprSendProvider` takes `distinctId`/`userToken` as props — passing a new distinctId re-identifies, passing `null` clears the instance ("kind of logout"). For Cadence's dev user-switcher: re-render the provider with the new `users.id` string and a freshly minted token. https://docs.suprsend.com/docs/integrate-javascript-sdk , https://docs.suprsend.com/docs/js-inapp-feed , https://docs.suprsend.com/docs/react-sdk
- Note for dev: **Sandbox does not verify tokens** — "SuprSend only verifies user tokens when Enhanced Security Mode is on … and it's off in Sandbox. A malformed or wrongly signed token still loads the inbox here." Good for local prototyping, but a trap: broken token code looks like working code until you enable the switch. https://docs.suprsend.com/docs/add-a-channel

## 7. SDKs

- Node server SDK: `@suprsend/node-sdk` v1.15.1 (published 2026-05-19), MIT, npm unpacked 558.8 KB. Authenticates with workspace key + secret; `workflows.trigger(WorkflowTriggerRequest)` wraps `POST /trigger/`. https://www.npmjs.com/package/@suprsend/node-sdk (via registry.npmjs.org), https://docs.suprsend.com/docs/node-trigger-workflow-from-api
- Headless React client: `@suprsend/react-core` v2.6.1 (published 2026-12-18), MIT, npm unpacked 102.9 KB — providers + `useSuprSendClient`/`useFeedClient`/`useFeedData` hooks, no UI. https://www.npmjs.com/package/@suprsend/react-core (via registry.npmjs.org), https://docs.suprsend.com/docs/react-sdk-headless-feed
- Prebuilt UI (NOT for Cadence): `@suprsend/react` v1.7.0 (2026-12-18), MIT, 472.8 KB unpacked — `Inbox`, `NotificationFeed` components. `@suprsend/web-sdk` v5.6.1 (2026-12-18), MIT, 527.2 KB unpacked — headless vanilla JS. https://www.npmjs.com/package/@suprsend/react , https://www.npmjs.com/package/@suprsend/web-sdk (via registry.npmjs.org)
- Raw `fetch` supported: yes — REST API is the documented fallback ("prefer direct integration"), and every trigger/feed/user endpoint above is plain HTTPS+JSON+Bearer. https://docs.suprsend.com/docs/developer/rest-api
- Licences: all four SDK repos are MIT. https://github.com/suprsend/suprsend-web-sdk , https://github.com/suprsend/suprsend-react-core
- Bundle size (minified+gzipped) as served in a browser: **unverified** — bundlephobia.com blocked automated access (Cloudflare challenge) on 2026-12-27. npm unpacked sizes above are a rough proxy; `@suprsend/react-core` (103 KB unpacked) is far smaller than the UI package (473 KB).

## 8. Local development and testing

- Test environments: every account gets Sandbox (pre-configured vendors, inbox unrestricted, expires after 30 days), Staging (Test Mode: notifications delivered only to designated internal testers, optional catch-all, "not in Sandbox or Production"), and Production. Custom workspaces via Management API. https://docs.suprsend.com/docs/workspaces , https://docs.suprsend.com/docs/developer/test-mode , https://docs.suprsend.com/docs/quick-start-guide
- Test-mode identifiers: Test Mode testers + catch-all channel; Enhanced Security Mode is off in Sandbox so client calls work without correct JWTs while prototyping. https://docs.suprsend.com/docs/developer/test-mode , https://docs.suprsend.com/docs/add-a-channel
- Running tests with **no network and no API key**: not possible against SuprSend — the platform is SaaS-only on Free/Essentials/Business (self-hosted infrastructure, BYOC, custom data-center region are all Enterprise-only). There is no documented offline/mock mode, no local emulator. Vitest suites must mock the REST/SDK boundary. https://www.suprsend.com/pricing
- Implication for Cadence: keep the SuprSend client behind one thin module (fetch wrapper) so `npm run test` mocks it; integration verification happens manually against a Sandbox/Staging workspace, not in CI. Sandbox inbox sends are unrestricted and unlimited by the 5-per-channel verified-channel cap that applies only to Email/SMS/WhatsApp. https://docs.suprsend.com/docs/quick-start-guide

## 9. Data

- Delete: `DELETE https://hub.suprsend.com/v1/user/{distinct_id}/` "permanently delete[s] a user … removes the profile, channel identities, preferences, and per-tenant overrides", immediate effect, 204. https://docs.suprsend.com/reference/delete-user , https://docs.suprsend.com/docs/users
- Export: Amazon S3 export — "Export SuprSend notification data and message templates to your Amazon S3 bucket as parquet and JSON files". Enterprise adds warehouse sync; Business adds "Sync notification logs to Segment or data warehouse" (sync-to-warehouse is a paid feature; plan-gating of S3 export unverified). https://docs.suprsend.com/docs/amazon_s3 , https://www.suprsend.com/pricing
- Hosting region: per-workspace data centre — "Customer Personal Data is stored in the hosting region of your workspace, the United States or the European Union" (DPA; SOC 2 Type II; AWS/GCP/Azure). A first-party blog (2026-02) adds APAC region provisioning. Enterprise-only custom/dedicated/multi-region. https://www.suprsend.com/data-processing-addendum , https://docs.suprsend.com/docs/workspaces , https://www.suprsend.com/post/enterprise-in-app-notifications-scalable-infrastructure-for-complex-saas-workflows
- Mandatory personal data: only `distinct_id` — no email, phone or name required for the in-app channel (inbox identity is generated by SuprSend). https://docs.suprsend.com/reference/create-update-users
- GDPR right-to-erasure supported via the delete API; DPA, sub-processor list (trust.suprsend.com) and DPF self-certification are published. https://docs.suprsend.com/docs/security , https://www.suprsend.com/data-processing-addendum

## 10. Project health

- Alive and shipping in 2026: `@suprsend/react-core` 2.6.1, `@suprsend/react` 1.7.0 and `@suprsend/web-sdk` 5.6.1 all published 2026-12-18; `@suprsend/node-sdk` 1.15.1 on 2026-05-19. GitHub org repos pushed within days of access date (suprsend-py-sdk 2026-12-24, documentation 2026-12-23, suprsend-react-sdk 2026-12-18). (npm registry + GitHub API, accessed 2026-12-27.)
- Docs have a maintained changelog section and now ship `llms.txt`, a CLI changelog and an MCP server changelog — active investment in developer experience. https://docs.suprsend.com/llms.txt , https://docs.suprsend.com/reference/cli-changelog
- Breaking change to know: `@suprsend/react-inbox` is **archived** (GitHub repo archived 2025; End-of-Support notice) and inbox auth moved from HMAC `subscriber_id` to signed JWT — any old blog/tutorial on SuprSend inbox is stale. https://github.com/suprsend/suprsend-react-inbox , https://docs.suprsend.com/docs/react-inbox-integration
- Not open source as a platform: SDKs are MIT, but the service is closed SaaS; self-hosted/BYOC deployments are Enterprise-only commercial offerings (the docs even keep a self-hosted changelog for that tier). https://www.suprsend.com/pricing , https://docs.suprsend.com/docs/self-hosted/changelog
- Company: SuprStack Inc (SuprSend), private, active, SF-registered with an Indian engineering entity; seed-stage, ~$3M total raised (PitchBook), latest seed May 2026 led by Chiratae Ventures (Crunchbase). Team size ~14–17 (Tracxn/PitchBook). **Secondary sources** — no first-party statement checked. Status: independent, no acquisition found. https://pitchbook.com/profiles/company/501500-17 , https://www.crunchbase.com/organization/suprsend , https://tracxn.com/d/companies/suprsend/__S-eGlD-tcoAJeUX77bz1f5IurQO3yVAHMly5PMPZU7A

## What this means for Cadence

- **Headless feed: easy.** Install `@suprsend/react-core` (2.6.1) inside `SuprSendProvider`; `useFeedData` gives list + page info + badge, `useFeedClient` gives `markAsRead`/`markAllAsRead`/`fetchNextPage`/`markAsArchived`, and `initializeSocketConnection` + the `feed.store_update` emitter give realtime new items and unread counts. Zero vendor UI. The list/unread/mark-all/pagination requirement maps 1:1 onto documented methods.
- **Identity: easy.** `String(users.id)` is literally the documented pattern for `distinct_id`; no email is needed because the inbox channel is auto-provisioned. Fan-out to admins (notify every admin) can use Objects with subscribers later; simple per-user triggers need nothing extra.
- **Browser auth for a switching user: moderate.** One server route mints an ES256 JWT (`entity_type: 'subscriber'`, `entity_id: users.id`, 1h expiry) with the workspace signing key; the dev panel switches users by re-rendering `SuprSendProvider` with the new `distinctId` + token. Remember Enhanced Security Mode must be turned on in the Production workspace for tokens to actually be enforced, and that Sandbox silently accepts bad tokens.
- **Trigger: easy but dashboard-coupled.** Server-side `fetch('https://hub.suprsend.com/trigger/', {Authorization: Bearer key, body: {workflow, recipients, data}})` is a supported first-class path; add an `idempotency_key` derived from `userId+action+timestamp`. The one-time cost is designing one in-app workflow + template in the dashboard (Sandbox first, then clone to Staging/Production).
- **Testing: the hard part.** No offline mode exists on the free tier, so `npm run test` must mock the SuprSend boundary — keep it behind one small fetch-wrapper module. Manual verification runs against the free Sandbox workspace (30-day expiry; recreate when it lapses).
- **Zero budget: workable.** 10k notifications/mo with no card covers a course project; the free tier's SuprSend branding applies to the prebuilt feed UI, which Cadence doesn't use (whether branding is enforced headlessly is unverified — likely moot).
- **Risk note:** seed-stage vendor (~$3M raised, small team). For a course/demo project this is acceptable; for anything long-lived, the archive of `@suprsend/react-inbox` shows SDK surface can shift — pin exact package versions.

## Open questions

- Whether SuprSend branding is enforced in any way on a fully headless, self-rendered feed on the Free plan — pricing only says branding applies to "In-app notification feed"; the headless docs don't mention a badge/watermark. Unverified (nothing to check without an account).
- Whether custom retention beyond the 30-day inbox default (first-party blog) is available on Free, and whether the 30-day default still holds in 2026 docs (no doc page states it; the blog and a G2 founder reply are the only sources — the G2 one is secondary).
- Exact rate-limit numbers on the trigger API — only a "fair-use" policy is published; apis.io's figures are third-party and unverified.
- Bundle size (min+gzip) of `@suprsend/react-core`/`@suprsend/web-sdk` — bundlephobia blocked access; only npm unpacked sizes are cited.
- Company funding/team figures are from secondary databases (PitchBook/Crunchbase/Tracxn), not first-party.
- Whether Staging/Production workspaces remain fully usable after the 30-day premium trial downgrades the account to Free (docs don't gate workspaces by plan, but this wasn't confirmable without an account).

## Sources

Accessed 2026-12-27 unless noted.

- https://www.suprsend.com/pricing — plans, free tier, branding, fair-use, FAQ
- https://docs.suprsend.com/docs/js-inapp-feed — headless JS feed client (fetch, mark-read, socket, badge, host overrides)
- https://github.com/suprsend/suprsend-web-sdk/blob/main/docs/inapp-feed.md — feed data shape, store_update emitter, socketio detail
- https://docs.suprsend.com/docs/react-sdk-headless-feed — `@suprsend/react-core` headless hooks
- https://docs.suprsend.com/docs/react-inbox-integration — drop-in vs headless options, react-inbox EOL notice
- https://docs.suprsend.com/docs/react-sdk — `SuprSendProvider` props (distinctId/userToken/reset semantics)
- https://docs.suprsend.com/docs/integrate-javascript-sdk — `@suprsend/web-sdk` identify/reset, v2 auth migration
- https://docs.suprsend.com/docs/client-authentication — ES256 user JWT, signing key, payload, refreshUserToken
- https://docs.suprsend.com/docs/add-a-channel — signing key handling, Sandbox skips token verification, inbox auto-provisioning
- https://docs.suprsend.com/docs/developer/api-keys — key types, enhanced security mode
- https://docs.suprsend.com/reference/trigger-workflow-api — POST /trigger/, Bearer auth, 100 recipients, idempotency
- https://docs.suprsend.com/docs/trigger-workflow — trigger payload schema, $skip_create, objects as recipients
- https://docs.suprsend.com/reference/idempotent-requests — idempotency key semantics (24h, 255 chars)
- https://docs.suprsend.com/reference/dynamic-workflow-trigger — dynamic single-step trigger (needs template slug)
- https://docs.suprsend.com/docs/developer/rest-api — REST as supported direct-integration path
- https://docs.suprsend.com/reference/list-messages — GET /v1/message/ (cursors, filters)
- https://docs.suprsend.com/reference/bulk-update-messages — PATCH /v1/bulk/message/ (read/unread/archive actions)
- https://docs.suprsend.com/docs/users — distinct_id guidance, email optionality, actor/avatar, delete
- https://docs.suprsend.com/reference/create-update-users — POST /v1/user/{distinct_id}/, $inbox auto-generated
- https://docs.suprsend.com/reference/edit-user-profile — $set/$unset operations, name property
- https://docs.suprsend.com/docs/workspaces — Sandbox/Staging/Production, isolation, data region per workspace
- https://docs.suprsend.com/docs/quick-start-guide — Sandbox 30-day expiry, verified-channel caps
- https://docs.suprsend.com/docs/developer/test-mode — Test Mode in Staging only
- https://docs.suprsend.com/reference/delete-user — DELETE /v1/user/{distinct_id}/
- https://docs.suprsend.com/docs/amazon_s3 — S3 export of notification data
- https://www.suprsend.com/data-processing-addendum — US/EU hosting, sub-processors, DPF
- https://docs.suprsend.com/docs/security — SOC 2 Type II, GDPR
- https://docs.suprsend.com/llms.txt — docs index (S3 export, changelogs)
- https://suprsend.com/post/11-reasons-to-use-in-app-inbox-notifications-in-your-product-communication-strategy — 30-day default retention (first-party blog)
- https://www.suprsend.com/post/enterprise-in-app-notifications-scalable-infrastructure-for-complex-saas-workflows — US/EU/APAC regions (first-party blog)
- https://www.npmjs.com/package/@suprsend/node-sdk , /@suprsend/react-core , /@suprsend/react , /@suprsend/web-sdk — versions, dates, licences, sizes (via registry.npmjs.org JSON, accessed 2026-12-27)
- https://github.com/suprsend/suprsend-react-inbox — archived repo, End-of-Support notice
- https://api.github.com/orgs/suprsend/repos — org activity (accessed 2026-12-27)
- https://pitchbook.com/profiles/company/501500-17 — company status/funding (secondary)
- https://www.crunchbase.com/organization/suprsend — company status, May 2026 seed (secondary)
- https://tracxn.com/d/companies/suprsend/__S-eGlD-tcoAJeUX77bz1f5IurQO3yVAHMly5PMPZU7A — team size, funding (secondary)
- https://apis.io/rate-limits/suprsend/suprsend-rate-limits — third-party rate-limit profile (secondary, unverified)
