# Knock against Cadence's notification service criteria

- Researched: 2026-12-27; ticket: https://github.com/Ingsuifon/cohort-005-project/issues/3

## Verdict

**Conditional fit — strongest candidate so far.** (1) Headless is an explicitly documented, first-class path: `@knocklabs/client` (UI-less) and `@knocklabs/react-core` (hooks only) exist as separate MIT packages, and every feed operation (list, badge counts, mark one/all read, paginate, archive) is also a documented REST endpoint callable with the public key. (2) Identity matches Cadence exactly: a user's `id` is the only required property — arbitrary string ids, no email needed unless you send email. (3) Server triggers are plain REST (`POST /v1/workflows/{key}/trigger`, Bearer secret key) with `Idempotency-Key` support; `fetch` is a first-class path, shown in cURL throughout the docs. No deal-breakers found. Watch items: the free tier keeps Knock branding (removal starts at $250/mo Starter); message *content* is authored in Knock workflow templates (dashboard), not ad-hoc inline; there is no offline test emulator, so `npm run test` must mock `fetch`. Free tier in one line: $0/mo, 10,000 messages, no card, unlimited workflows/seats/environments, in-app feed items kept indefinitely.

## Scorecard

| # | Criterion | Rating | Note |
|---|-----------|--------|------|
| 1 | Free tier | Good | $0/mo, 10k messages, no card, unlimited seats & environments; branding stays; logs 30 days but feed items forever |
| 2 | In-app feed headless | Good | Every operation documented as REST endpoint; headless hooks + UI-less client |
| 3 | Realtime | Good | WebSocket (Phoenix), browser-direct, headless `feed.on("messages.new")`; payload is badge counts, not full message |
| 4 | Subscriber identity | Good | `id` is the only required property; email optional; fan-out via `recipients` array |
| 5 | Trigger API | Good | Plain REST, Idempotency-Key (24h), tier-5 rate limit (1,000 rps); content authored in dashboard workflows, not inline |
| 6 | Browser auth | Good | RS256 signed JWT via `signUserToken`, ~1h default expiry; enhanced security optional; clean user switching via `authenticate`/`logout` |
| 7 | SDKs | Good | Node SDK (Apache-2.0), headless React hooks (MIT), UI-less client (MIT); raw fetch documented; bundle size unverified |
| 8 | Local dev & testing | Partial | Dev environment + `sandbox_mode`/`skip_delay` on trigger; no offline emulator — vitest tests must mock `fetch` |
| 9 | Data | Good | Delete/bulk-delete user APIs, account deletion, US/EU residency; only `id` mandatory |
| 10 | Project health | Good | SDKs shipped Nov–Dec 2026; independent company (founded 2021, $18M raised); positioning broadened to "agentic customer engagement" |

## 1. Free tier

- Current plan names (2026): **Free** ($0/mo), **Starter** ($250/mo + usage), **Enterprise** (custom). The old "Developer" plan name is gone from the pricing page. (https://knock.app/pricing)
- Free includes: up to **10,000 messages/mo** (one message = one user on one channel; bounces excluded), 500 guide recipients, 500 agent credits, and "**no credit card required**". (https://knock.app/pricing)
- Free also includes unlimited: stored profiles, workflows, broadcasts, in-app guides, delivery channels, **team members (seats)**, feeds per recipient, **isolated environments**, plus batching, preferences, multi-tenancy, Google SSO, and 99.9% uptime SLA. (https://knock.app/pricing)
- **No hard cap**: if you exceed 10k messages without a billing method, Knock says it continues service and contacts you about adding billing. (https://knock.app/pricing — FAQ)
- **Branding/watermark**: "Remove Knock branding" is **No on Free**, Yes on Starter — i.e. the free tier keeps Knock branding. The pricing page does not detail what this looks like in the in-app feed; the exact form (badge/watermark) is **unverified**. (https://knock.app/pricing)
- **Retention**: log (dashboard/message log) retention is **30 days** on Free/Starter (90 on Enterprise), but the data-retention doc states "**In-app feed notifications are available indefinitely**" — recipients can keep fetching `FeedItem`s and updating their status after log expiry. Feed retention in the pricing table is "Unlimited" on all plans. (https://docs.knock.app/manage-your-account/data-retention; https://knock.app/pricing)
- API-key creation is unlimited per environment; each key is scoped to its environment. (https://docs.knock.app/api-reference/overview)

## 2. In-app feed, headless

- Every feed operation is a documented REST endpoint callable **with the public key** (`pk_*`) from the browser: `GET /v1/users/:id/feeds/:channel_id` (list), badge counts via feed metadata, `PUT /v1/messages/:message_id/:status` and `DELETE …/:status` (mark one), `POST /v1/messages/batch/:status` (mark many), `POST /v1/channels/:channel_id/messages/bulk/:action` (bulk all/delete). (https://docs.knock.app/in-app-ui/security-and-authentication — "Public API key endpoints" table)
- Headless is an official docs page: "Build your own feed UI (headless)" using `KnockProvider`, `useKnockClient`, `useNotifications`, `useNotificationStore` — the docs render a fully custom UI from `items` and `metadata` (`unread_count`, `unseen_count`). (https://docs.knock.app/in-app-ui/react/headless/feed)
- Package layout (from package.json, main branch / published types):
  - **`@knocklabs/client`** (0.23.1, MIT): UI-less framework-agnostic client. Deps: `@knocklabs/types`, `@tanstack/store`, `eventemitter2`, `nanoid`, `phoenix` (WebSocket), `urlpattern-polyfill`. Exposes a feed client with `fetch()`, `fetchNextPage()`, `markAsRead/markAllAsRead/markAsUnread`, `markAsSeen/markAllAsSeen`, `markAsArchived/markAllAsArchived/markAsUnarchived`, `markAsInteracted`, and `on()/off()` events, plus a `FeedStore` (tanstack store, zustand-compatible API) holding `items` and metadata. (https://github.com/knocklabs/javascript/tree/main/packages/client; https://cdn.jsdelivr.net/npm/@knocklabs/client@0.23.1/dist/types/clients/feed/feed.d.ts)
  - **`@knocklabs/react-core`** (0.17.x, MIT): headless hooks. Deps only `@knocklabs/client`, `@tanstack/react-store`, `date-fns`, `swr`; peer react ^17||^18||^19. Exports: `KnockProvider`, `useKnockClient`, `useAuthenticatedKnockClient`, `useKnockAuthState`, `KnockFeedProvider`, `useNotifications`, `useNotificationStore`, `useKnockFeed`, `useCreateNotificationStore`, `useFeedSettings`, `usePreferences`. **No vendor UI drags in here.** (https://github.com/knocklabs/javascript/tree/main/packages/react-core — src/index.ts)
  - **`@knocklabs/react`** (0.15.x, MIT): the full UI package — re-exports react-core **plus** prebuilt components (`NotificationFeed`, `NotificationFeedPopover`, `NotificationFeed`, `NotificationIconButton`, `UnseenBadge`, `MarkAsRead`, guide components) and drags in Knock's Telegraph design system (`@telegraph/*`), `@radix-ui/react-dialog`, `@radix-ui/react-hover-card`, `@popperjs/core`, `lucide-react`. **This is the package that drags vendor UI in — Cadence should avoid it** and use `@knocklabs/react-core` (which re-exports through `@knocklabs/react` too, but importing `@knocklabs/react` installs the UI deps). (https://github.com/knocklabs/javascript/tree/main/packages/react — package.json, src/index.ts)
- Note on the hooks named in the ticket: `KnockFeedProvider`, `useNotifications`, `useNotificationStore` exist; **`useUnseenCount` is not in the current export list** (badge counts come from `metadata.unseen_count`/`unread_count` in the store, or `useKnockFeed`); `markAsRead` etc. are **methods on the feed client** (`feedClient.markAsRead(item)`), not hooks. A framework-agnostic "Custom UI (headless)" page also documents the low-level primitives. (https://github.com/knocklabs/javascript/tree/main/packages/react-core; https://docs.knock.app/in-app-ui/feeds/custom-ui)
- Pagination: cursor-based `after`/`before`, `page_size` 1–50 (default 50), plus `fetchNextPage()` on the client; archived items excluded by default and filterable. (https://docs.knock.app/api-reference/overview; https://docs.knock.app/in-app-ui/api-overview)

## 3. Realtime

- Mechanism: **WebSocket** ("Our in-app API comes ready with websocket support"; SDKs "use WebSockets to deliver real-time updates"). The underlying transport is Phoenix (the client depends on `phoenix` 1.8). (https://docs.knock.app/in-app-ui/overview; https://docs.knock.app/in-app-ui/security-and-authentication; https://github.com/knocklabs/javascript/tree/main/packages/client)
- The server pushes one event, `new-message` ("Emitted when a new message is produced over an in-app channel. Will not contain the full message contents, but will include metadata about the updated badge counts. Might be throttled."). The client library surfaces this as feed event `"messages.new"` plus local store events (`items.received.*`, `items.read`, `items.seen`, `items.archived`, …) — so your UI refetches on the event; the socket is a signal + badge counts, not a message stream. (https://docs.knock.app/in-app-ui/api-overview; https://cdn.jsdelivr.net/npm/@knocklabs/client@0.23.1/dist/types/clients/feed/types.d.ts)
- Usable without vendor UI: yes — the headless feed client subscribes to socket events itself (`SocketManager` inside `@knocklabs/client`); with hooks, `feedClient.on("messages.new", …)`. (https://docs.knock.app/in-app-ui/react/headless/feed; https://github.com/knocklabs/javascript/tree/main/packages/client)
- Reachable straight from the browser: yes — it connects to `*.knock.app` subdomains with the public key; docs show the CSP entry needed (`connect-src https://*.knock.app wss://*.knock.app`). (https://docs.knock.app/in-app-ui/security-and-authentication)

## 4. Subscriber identity

- Arbitrary ids: "We recommend using your internal user identifier for the `id` value, which is the **only required property**." Cadence's numeric `users.id` as a string works; docs' own examples use `"1"`. Every identification path is an upsert. (https://docs.knock.app/managing-recipients/identifying-recipients)
- Email: **not required** for identification; reserved properties (`email`, `phone_number`) are "required for certain channel steps" — i.e. only if you send those channels. In-app-only Cadence needs no email. `name` and `avatar` are optional reserved properties; custom properties are free-form (≤256 kB). (https://docs.knock.app/managing-recipients/identifying-recipients)
- Where to identify: server-side `PUT /v1/users/{user_id}` (direct), inline in the trigger payload (`recipients: [{id, name, …}]`), client-side via `KnockProvider user={{id}}` (upserts on mount), or bulk. (https://docs.knock.app/managing-recipients/identifying-recipients)
- Fan-out to several subscribers: the trigger accepts a `recipients` **array** (`"recipients": ["dr_grant", "dr_sattler", …]`) with inline identification supported; non-user recipients (objects) also supported on all plans. (https://docs.knock.app/api-reference/workflows/trigger; https://knock.app/pricing)

## 5. Trigger API

- Endpoint: `POST /v1/workflows/{key}/trigger`, `Authorization: Bearer <secret key>`, JSON body `{recipients, actor, data, tenant, cancellation_key, settings}`; runs asynchronously and returns `{workflow_run_id}`. Documented with raw cURL, so **plain `fetch` is a supported, first-class path**, not a fringe one; the API also publishes an OpenAPI spec. (https://docs.knock.app/api-reference/workflows/trigger; https://docs.knock.app/api-reference/overview)
- Idempotency: `Idempotency-Key` header on the trigger (the only endpoint supporting it), up to 255 chars, **24-hour** replay window, only 2xx responses cached. (https://docs.knock.app/api-reference/overview)
- Rate limits: per-endpoint tiers scoped per environment (and per user for signed tokens); trigger is **tier 5 = 1,000 requests/second**; tiers run 1/5/60/200/1,000 rps. (https://docs.knock.app/api-reference/overview)
- Templates vs ad-hoc: content is authored in a **workflow** in the Knock dashboard (block templates, liquid); the trigger passes `data` that the templates render. There is **no ad-hoc inline content** on the trigger — Cadence must create a workflow (e.g. `course-lesson-complete`) in the dashboard first. Workflow runs pass `data` through to the `FeedItem.blocks`. (https://docs.knock.app/api-reference/workflows/trigger; https://docs.knock.app/in-app-ui/api-overview)

## 6. Browser auth

- Default mode: the **public API key alone** authorizes client requests as any user; "Enhanced security mode" (per environment, off by default) additionally requires a **signed user token**. Docs recommend enabling it before going to production and keeping it off in development — exactly matching Cadence's dev-panel user switching. (https://docs.knock.app/in-app-ui/security-and-authentication)
- Token: your backend signs an **RS256 JWT** with an **application signing key** (created in dashboard under Platform → API keys; recommended env var `KNOCK_SIGNING_KEY`; shown as base64 PEM or PEM). Claims: `sub` = user id (required), `iat`/`exp` recommended; optional UCAN-style `grants` for fine-grained access (e.g. `feed/read`, `feed/update`). (https://docs.knock.app/in-app-ui/security-and-authentication)
- `@knocklabs/node` exports `signUserToken(userId, { expiresInSeconds, signingKey, … })` — **default expiry 3,600 seconds**; uses `jose`; advanced grants via `buildUserTokenGrant`. (https://github.com/knocklabs/knock-node#jwt-token-signing; https://docs.knock.app/in-app-ui/security-and-authentication)
- Switching users in one browser: call `knockClient.authenticate({id}, userToken)` again — "At any time your application can call the `authenticate` method again with an updated user token and the connection to the Knock real-time service will be restarted"; the client also has `logout()` which tears down the socket/state, and an `authStore` that notifies subscribers on auth transitions. In React, changing the `user`/`userToken` props on `KnockProvider` does the same. No cookies or vendor session involved. (https://docs.knock.app/in-app-ui/security-and-authentication; https://cdn.jsdelivr.net/npm/@knocklabs/client@0.23.1/dist/types/knock.d.ts)

## 7. SDKs

- Node server SDK: **`@knocklabs/node`** — latest **1.46.0, published 2026-12-24**, license **Apache-2.0**, repo active (pushed 2026-12-23). (https://www.npmjs.com/package/@knocklabs/node; https://github.com/knocklabs/knock-node)
- Headless React client hooks: **`@knocklabs/react-core`** (MIT, exports `KnockProvider`, `useNotifications`, `useNotificationStore`, …) on top of **`@knocklabs/client`** (MIT). Both from the official monorepo `knocklabs/javascript` (MIT, pushed 2026-12-24). Latest publishes: client **0.23.1** (2026-11-06), react **0.15.1** (2026-11-06). (https://www.npmjs.com/package/@knocklabs/client; https://github.com/knocklabs/javascript)
- Raw `fetch`: supported — REST endpoints documented with cURL examples, OpenAPI spec published (`https://docs.knock.app/openapi.json`). (https://docs.knock.app/api-reference/overview)
- Bundle size: **unverified** — bundlephobia/bundlejs could not be queried successfully during research. Verified indirectly: `@knocklabs/client`'s runtime deps are only tanstack store, phoenix, eventemitter2, nanoid, urlpattern-polyfill; `@knocklabs/react-core` adds tanstack react-store, date-fns, swr. The heavyweight deps (Telegraph, Radix, lucide) live only in the UI package. (https://github.com/knocklabs/javascript/tree/main/packages/client; https://github.com/knocklabs/javascript/tree/main/packages/react-core)
- Other official SDKs: Python, Ruby, Go, PHP, Java, C#, Elixir. (https://docs.knock.app/api-reference/overview)

## 8. Local development and testing

- Environments: every account starts with **production**; a dashboard toggle ("Enable environments", irreversible) adds an isolated **development** environment with its own data and its own `pk_`/`sk_` key pair; you can add more environments (staging) — **unlimited environments on every plan**. Environment selection is purely by which key you use ("API requests will be scoped to the provided key's environment"). (https://docs.knock.app/version-control/environments; https://docs.knock.app/api-reference/overview; https://knock.app/pricing)
- Sandbox: trigger accepts `settings: { sandbox_mode: true, skip_delay: true }` — sandbox mode "generates and previews the messages without delivering them to the underlying providers" (the dashboard test runner exposes the same toggles). Useful for CI-style programmatic tests against the real API. (https://docs.knock.app/send-notifications/testing-workflows)
- Test-mode identifiers: there is **no Stripe-style `sk_test_`/`pk_test_` split** — dev/prod separation is by environment keys (docs' cURL examples use `sk_test_…` as a placeholder only). No test-mode id prefix is documented. (https://docs.knock.app/api-reference/overview; https://docs.knock.app/version-control/environments)
- **No offline mode**: Knock has no local emulator, mock server, or in-memory fake for tests. For Cadence's "no network, no API key" vitest constraint, the practical approach is mocking `fetch`/the transport around your own thin wrapper module and unit-testing that; `@knocklabs/client` has no documented injectable fake transport (it does expose an internal `ApiClient`/gateway transport, but this is undocumented — treat as unverified). (https://docs.knock.app/send-notifications/testing-workflows; https://github.com/knocklabs/javascript)

## 9. Data

- Delete: `DELETE /v1/users/:id` ("Delete user"), `POST /v1/users/bulk/delete` (bulk operation), bulk deletes for objects/tenants; account self-deletion documented. In-app feed items can also be bulk-deleted/archived via `POST /v1/channels/:channel_id/messages/bulk/:action`. (https://docs.knock.app/api-reference/users/delete; https://docs.knock.app/api-reference/users/bulk/delete; https://docs.knock.app/manage-your-account/account-deletion; https://docs.knock.app/in-app-ui/security-and-authentication)
- Export: a **Warehouse export** extension exists for notification analytics (plan availability on Free unverified); messages/feed items are fetchable via REST (`GET /v1/users/:id/feeds/:channel_id`, `GET /v1/users/:id/messages`). (https://docs.knock.app/integrations/extensions/warehouse-export; https://docs.knock.app/in-app-ui/security-and-authentication)
- Hosting region: **US (Ohio)** or **EU (Frankfurt)**, chosen at signup, fixed for the account's life, **available on every plan**. Some non-regional data (CLI/MCP sign-in via WorkOS, billing via Orb/Stripe with hashed recipient IDs) always sits in the US. (https://docs.knock.app/manage-your-account/data-residency)
- Mandatory personal data: only the recipient `id`. No email/phone/name required for an in-app-only integration. Compliance: SOC 2 Type 2, GDPR, CCPA on all plans. (https://docs.knock.app/managing-recipients/identifying-recipients; https://knock.app/pricing)

## 10. Project health

- Alive and active: docs and changelog current through December 2026 (homepage "Last updated December 22, 2026"); SDK releases `@knocklabs/node` 1.46.0 (2026-12-24), `@knocklabs/client` 0.23.1 / `@knocklabs/react` 0.15.1 (2026-11-06); `knocklabs/javascript` and `knocklabs/knock-node` repos pushed 2026-12-23/24, neither archived. (https://knock.app/; https://www.npmjs.com/package/@knocklabs/node; https://github.com/knocklabs/javascript)
- Company: **Knock Labs, Inc.**, founded 2021 (Sam Seely, CEO; Chris Bell, CTO), New York; independent and privately held, **not acquired, not deprecated**. Raised $6M seed (Afore) and $12M Series A (Craft Ventures, Feb 2024; total $18M) — funding details are from the company's own announcement/press release and TechCrunch (primary/press). ~50 employees (PitchBook, Oct 2026 — secondary). (https://knock.app/blog/announcing-our-series-a; https://techcrunch.com/2024/02/15/knock-takes-the-pain-out-of-building-notification-workflows; https://content.pitchbook.com/profiles/company/489401-02)
- Direction note: in 2025–2026 Knock broadened its positioning from "notification infrastructure" to "**agentic customer engagement infrastructure**" (AI agents building messaging, in-app guides, broadcasts) — the company calls this an expanded scope, not a pivot; in-app feeds remain a core product surface. Open source: **not open-source core** (hosted SaaS; only the SDKs are open source). (https://knock.app/blog/our-2025-letter-knock-community; https://knock.app/)

## What this means for Cadence

- **Headless feed: easy.** Install `@knocklabs/react-core` (not `@knocklabs/react`); `KnockProvider` + `useNotifications` + `useNotificationStore` give items, `metadata.unread_count`/`unseen_count`, and a feed client with `fetchNextPage`, `markAsRead`/`markAllAsRead`, `markAsArchived`, and `on("messages.new")` for realtime. Alternatively, everything is plain REST under the public key if you want zero SDK in the browser. (Sources: §2, §3)
- **Arbitrary subscriber id, no email: exact match.** Identify with `id: String(users.id)` server-side (inline in the trigger is simplest — one request per notification), name optional, no email. (Sources: §4)
- **Browser auth for a switching user: easy.** With enhanced security mode off (fine for a local demo), the public key plus `user={{id}}` is all that's needed, and switching is just changing the prop / re-calling `authenticate`. If you want the production-grade path anyway, mint an RS256 token per user in the loader with `signUserToken(userId)` (default 1 h expiry) — cookie session → server token endpoint → pass to `KnockProvider userToken`. (Sources: §6)
- **Server trigger: easy with `fetch`** — one `POST /v1/workflows/{key}/trigger` with `Authorization: Bearer sk_…` and `{recipients, data}`; add an `Idempotency-Key` derived from event+user. Constraint to plan around: the workflow (and its in-app template blocks) must be authored once in the Knock dashboard, not inline in code. (Sources: §5)
- **Testing with no key: the weak spot.** No offline emulator; sandbox_mode still calls the real API. Expect a thin `notify()` wrapper module whose unit tests mock global `fetch` (no vendor code under test), with the real Knock path exercised manually against the free development environment. (Sources: §8)
- **Free tier fits the constraints**: 10,000 messages/mo is far above a course demo's volume; unlimited environments/seats; in-app feed items never expire; the only real cost is Knock branding remaining visible (if rendered by their UI — with fully custom UI the practical impact is likely limited to emails/dashboard, which Cadence won't use, but this is **unverified**). (Sources: §1)

## Open questions

- What exactly "Knock branding" renders as in a **fully custom** (headless) feed on the Free plan — the pricing page says it is not removable on Free, but the enforcement point (prebuilt components only? watermark injected into feed content? email layouts?) is not documented. Unverified; tried docs search on "branding" (only email template branding docs found).
- Bundle sizes of `@knocklabs/client` / `@knocklabs/react-core` (bundlephobia/bundlejs unreachable during research).
- Whether `@knocklabs/client`'s transport can be faked/stubbed for offline tests (internal `gatewayTransport` exists but is undocumented).
- Warehouse export availability on the Free plan (page found, plan matrix not checked).
- Rate-limit tier table values are rendered from a table whose labels were stripped in the fetched markdown (values 1/5/60/200/1,000 rps confirmed via page text; tier-to-endpoint mapping for non-trigger endpoints unverified).

## Sources

All accessed 2026-12-27.

1. https://knock.app/pricing — plans, quotas, branding, retention, FAQ
2. https://docs.knock.app/in-app-ui/security-and-authentication — public-key endpoints, RS256 user tokens, grants, socket CSP
3. https://docs.knock.app/in-app-ui/api-overview — feed API, FeedItem/FeedMetadata, websocket events
4. https://docs.knock.app/in-app-ui/react/headless/feed — headless hooks docs
5. https://docs.knock.app/in-app-ui/overview — websocket support statement
6. https://docs.knock.app/in-app-ui/feeds/custom-ui — framework-agnostic custom UI (referenced via docs index)
7. https://docs.knock.app/version-control/environments — development/production environments
8. https://docs.knock.app/managing-recipients/identifying-recipients — user identification, required properties, inline identify
9. https://docs.knock.app/api-reference/workflows/trigger — trigger endpoint, sandbox_mode/skip_delay
10. https://docs.knock.app/api-reference/overview — auth, rate-limit tiers, idempotency, pagination, OpenAPI
11. https://docs.knock.app/send-notifications/testing-workflows — test runner, sandbox mode semantics
12. https://docs.knock.app/manage-your-account/data-retention — 30-day log retention, feed items indefinite
13. https://docs.knock.app/manage-your-account/data-residency — US/EU regions
14. https://docs.knock.app/manage-your-account/account-deletion — account deletion (via docs index)
15. https://github.com/knocklabs/javascript — monorepo (client 0.23.x, react 0.15.x, react-core 0.17.x; MIT)
16. https://github.com/knocklabs/javascript/tree/main/packages/client — package.json, feed client types
17. https://github.com/knocklabs/javascript/tree/main/packages/react-core — package.json, src/index.ts exports
18. https://github.com/knocklabs/javascript/tree/main/packages/react — package.json (UI deps), src/index.ts
19. https://github.com/knocklabs/knock-node — Node SDK, README JWT token signing
20. https://www.npmjs.com/package/@knocklabs/client — v0.23.1, 2026-11-06, MIT
21. https://www.npmjs.com/package/@knocklabs/react — v0.15.1, 2026-11-06, MIT
22. https://www.npmjs.com/package/@knocklabs/node — v1.46.0, 2026-12-24, Apache-2.0
23. https://cdn.jsdelivr.net/npm/@knocklabs/client@0.23.1/dist/types/clients/feed/feed.d.ts and …/types.d.ts, …/knock.d.ts — published API surface
24. https://docs.knock.app/llms.txt — docs index
25. https://knock.app/blog/announcing-our-series-a — company funding (primary, company blog)
26. https://techcrunch.com/2024/02/15/knock-takes-the-pain-out-of-building-notification-workflows — funding (secondary/press)
27. https://knock.app/blog/our-2025-letter-knock-community — 2025 activity, direction
28. https://knock.app/ — homepage, "Last updated December 22, 2026"
29. https://content.pitchbook.com/profiles/company/489401-02 — headcount (secondary)
