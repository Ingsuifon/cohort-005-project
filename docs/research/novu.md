# Novu against Cadence's notification service criteria

- Researched: 2026-12-27; ticket: https://github.com/Ingsuifon/cohort-005-project/issues/2

## Verdict

Conditional fit — good fit for Cadence's use case, with one testing caveat. (1) Headless is a first-class, documented path: `@novu/react` hooks (`useNotifications`, `useCounts`, `useNovu`) and the UI-less `@novu/js` client, plus raw v2 REST, with WebSocket realtime — no vendor inbox component required. (2) Subscribers are keyed by an arbitrary `subscriberId` (our numeric `users.id` as a string works), email is optional, and browser auth is exactly the "server mints a short-lived session for one subscriber" model Cadence wants (signed subscriber tokens, 1 h default). (3) The free tier is generous: 10,000 workflow runs/month, unlimited subscribers, no credit card. No hard deal-breakers. Caveats: `npm run test` cannot touch Novu without a key — you must mock your own fetch wrapper (no vendor offline/test-mode support); Free caps at 5 workflows and in-app items are retained 30 days. Free tier in one line: $0/month, 10K workflow runs, unlimited subscribers, 5 workflows, 2 environments (dev + prod), 60 RPS, 30-day inbox retention, no card required.

## Scorecard

| # | Criterion | Rating | Note |
|---|-----------|--------|------|
| 1 | Free tier | Good | 10K runs/mo, unlimited subscribers, 2 environments, 3 seats, no card, no watermark issue headless; 30-day in-app retention |
| 2 | In-app feed, headless | Good | Dedicated Headless Mode docs; list/count/read/readAll/archive/paginate via hooks, `@novu/js`, or v2 REST |
| 3 | Realtime | Good | WebSocket (PartySocket on cloud), auto-maintained, works UI-less straight from the browser |
| 4 | Subscriber identity | Good | Arbitrary `subscriberId`; email optional; name/avatar optional; topics fan out to groups |
| 5 | Trigger API | Good | `POST /v1/events/trigger` is the primary documented path; `transactionId` dedup; 60 RPS on Free |
| 6 | Browser auth | Good | Novu-signed subscriber tokens (≤1 h) minted by your server; HMAC deprecated; user switching built in |
| 7 | SDKs | Partial | `@novu/js` is lean (~40 KB gzip); `@novu/react` heavy (~164 KB gzip); client packages ISC, repo license NOASSERTION |
| 8 | Local dev/testing | Partial | Development environment is the sandbox and accepts plain subscriber IDs; but no offline/test-mode support for `npm run test` |
| 9 | Data | Partial | Delete APIs solid (subscriber cascade, message delete); no documented export API; US/EU residency on Free |
| 10 | Project health | Good | Very active (releases 2026-12-15, repo pushed 2026-12-24); expanding into agent comms, Notify not deprecated |

## 1. Free tier

- Free plan is $0/month, "No credit card required", "Free forever, not a trial" (https://novu.co/pricing).
- 10,000 workflow runs/month. "A workflow run is one execution of a workflow for one subscriber"; all steps/channels inside count as one run; topic broadcast = 1 run per subscriber; runs across all environments count toward one organization total (https://novu.co/pricing, https://docs.novu.co/platform/account/billing).
- Free stops new workflow runs at the 10,000 included runs until the period resets or you upgrade (https://docs.novu.co/platform/account/billing). The rejection is reported as HTTP 402 in a third-party account check — secondary, unverified from first-party docs (https://kiyoru365g.blogspot.com/2026/12/novu-vs-svix-vs-knock-december-2026.html).
- Unlimited subscribers on every plan; subscribers are never priced per user (https://novu.co/pricing).
- 5 workflows, 20 steps per workflow, 2 environments (Development + Production), 3 team members (https://docs.novu.co/platform/developer/limits, https://novu.co/pricing).
- Throughput 60 events RPS on Free (240 Pro, 600 Team) (https://novu.co/pricing, https://docs.novu.co/api-reference/rate-limiting).
- In-app inbox channel included on Free; email/SMS/push/chat too (https://novu.co/pricing).
- Inbox feed retention 30 days on Free (90 days Pro/Team); activity feed retention 24 h on Free (https://docs.novu.co/platform/developer/limits, https://novu.co/pricing).
- "Remove Novu branding" is not included on Free — the toggle is disabled on the free plan. Branding appears on the vendor's Inbox UI and emails, not on headless feeds; Cadence's own UI shows no Novu branding either way (https://novu.co/pricing, https://docs.novu.co/platform/inbox/prepare-for-production).
- No credit card required (https://novu.co/pricing). US and EU data residency on Free; 99% uptime SLA (https://novu.co/pricing).
- Delay/digest windows capped at 24 h and throttle at 1 h on Free — fine for transactional notifications (https://docs.novu.co/platform/developer/limits).

## 2. In-app feed, headless

- Headless is documented as a supported mode with its own page: "Build a fully custom notification inbox with Novu's headless React hooks without being constrained by the default `<Inbox />` UI" (https://docs.novu.co/platform/inbox/headless-mode).
- `@novu/react` exports `NovuProvider`, `useNotifications` (list, `isLoading`, `hasMore`, `fetchMore` pagination), `useCounts` (filtered counts, e.g. `filters: [{ read: false }]` for unread), and `useNovu` (client instance for actions `novu.notifications.read/archive/readAll/...`) (https://docs.novu.co/platform/inbox/headless-mode, https://docs.novu.co/platform/sdks/react).
- `@novu/js` is the framework-agnostic headless client: `novu.notifications.list/count/read/unread/readAll/archive/archiveAll/delete/deleteAll/snooze`, `novu.preferences.list/update` — the docs show a full vanilla-JS example with no vendor UI (https://docs.novu.co/platform/sdks/javascript, https://docs.novu.co/.mintlify/skills/inbox-integration/references/headless-inbox-examples).
- Raw REST covers everything the hooks do, v2 Inbox endpoints per subscriber: list notifications, counts (multi-filter), mark one read/unread, mark all read, seen, archive/unarchive, archive all, delete one/all, snooze (https://docs.novu.co/api-reference, Inbox section: e.g. https://docs.novu.co/api-reference/subscribers/mark-a-notification-as-read.md).
- Pagination is cursor-based (`limit`, `after`, `before`) with `hasMore` in list responses (https://docs.novu.co/api-reference/pagination.md, https://docs.novu.co/platform/sdks/javascript).
- The old v1 subscriber-notification endpoints (list, update state, unseen count) are explicitly marked "deprecated, use v2 API instead" (https://docs.novu.co/api-reference/subscribers/retrieve-subscriber-notifications.md).
- Notification objects carry `subject`, `body`, `avatar`, `redirect`, `data` (custom payload), `tags`, `severity`, read/seen/archived state (https://docs.novu.co/platform/sdks/javascript).

## 3. Realtime

- Mechanism is WebSocket, not SSE and not polling: "The `@novu/js` client automatically maintains a WebSocket connection for real-time notification updates. No additional configuration is needed" (https://docs.novu.co/.mintlify/skills/inbox-integration/references/headless-inbox-examples).
- Cloud connections use PartySocket (plain WebSocket); self-hosted uses socket.io; selectable via `socketOptions.socketType` `'cloud' | 'self-hosted'` (https://docs.novu.co/platform/sdks/javascript).
- Real-time events usable without vendor UI: `notifications.notification_received`, `notifications.unread_count_changed`, `notifications.unseen_count_changed`, plus socket lifecycle events (`socket.connect.resolved`, `socket.disconnect.resolved`, `socket.reconnect.resolved`) via `novu.on(...)`; the React hooks (`useNotifications`, `useCounts`) subscribe automatically (https://docs.novu.co/platform/inbox/headless-mode, https://docs.novu.co/platform/sdks/javascript).
- Reachable straight from the browser: the same socket the `<Inbox />` uses is opened by the headless client; the session/token is sent in the socket handshake, never in the URL (https://docs.novu.co/platform/sdks/javascript).
- Endpoints: US `wss://ws.novu.co` (default), EU `wss://eu.socket.novu.co`; API keys are region-bound (https://docs.novu.co/platform/additional-resources/security, https://docs.novu.co/api-reference/authentication.md).
- Unverified: raw WebSocket protocol details (handshake message shapes) are not documented for hand-rolled clients — using the SDK's socket is the supported route; a "roll your own WS client" protocol spec was not found in the docs.

## 4. Subscriber identity

- Arbitrary IDs: "Use your application's internal user ID as the `subscriberId`" and FAQ "You can use any unique ID as subscriberId" (e.g. `auth0|userId` patterns) — Cadence's `String(users.id)` works (https://docs.novu.co/platform/concepts/subscribers).
- Email is not required: "subscriberId is a required field, rest other fields are optional" on create; in the trigger OpenAPI schema `SubscriberPayloadDto` requires only `subscriberId` — `email`, `phone`, `firstName`, `lastName`, `avatar`, `locale`, `timezone`, `data` are all optional (https://docs.novu.co/api-reference/subscribers/create-a-subscriber.md, https://docs.novu.co/api-reference/events/trigger-event.md).
- Name/avatar fields exist on the subscriber profile and are settable at trigger time (just-in-time upsert) or ahead of time (https://docs.novu.co/platform/concepts/subscribers).
- Two subscribers may share an email; `subscriberId` is the only unique key (https://docs.novu.co/platform/concepts/subscribers).
- Fan-out to several subscribers: Topics — create a topic (e.g. `admins`), subscribe subscriber IDs, trigger `to: { type: "Topic", topicKey: "admins" }`; each subscribing subscriber that passes filters costs one run (https://docs.novu.co/platform/concepts/topics, https://docs.novu.co/api-reference/topics/create-topic-subscriptions.md, https://novu.co/pricing FAQ). Alternatives: `to` array (max 100 recipients), bulk trigger (100 events/request), broadcast to all (https://docs.novu.co/api-reference/events/trigger-event.md).
- Note: "a notification cannot be sent without a subscriber" — but just-in-time creation means you never need a separate create call (https://docs.novu.co/platform/concepts/subscribers).

## 5. Trigger API

- Primary documented path is the REST trigger: `POST https://api.novu.co/v1/events/trigger` with `Authorization: ApiKey <NOVU_SECRET_KEY>`, body `{ "name": "<workflowId>", "to": "<subscriberId>" | {...} | [{...}|{topicKey}], "payload": {...}, "transactionId": "<optional>" }`; response `{ acknowledged, status, transactionId }` (https://docs.novu.co/api-reference/events/trigger-event.md).
- Templates, not ad-hoc content: the in-app step's subject/body live in a workflow (created in the dashboard or synced via the Novu Framework bridge); the trigger only passes `payload` for personalization. Cadence would define e.g. 1–2 in-app workflows and vary content via payload (https://docs.novu.co/platform/workflow, https://docs.novu.co/api-reference/events/trigger-event.md).
- Idempotency: `transactionId` in the body deduplicates "during trigger processing" (same id re-sent → trigger ignored; retention depends on billing tier) but is explicitly "not a substitute for idempotency"; the stronger `Idempotency-Key` header dedupes at the API layer — however "Idempotency is not enabled for all organizations. Contact support" (https://docs.novu.co/api-reference/events/trigger-event.md, https://docs.novu.co/api-reference/idempotency.md).
- Rate limits: Events category 60 RPS on Free; token-bucket with `RateLimit-*` response headers and 429 + `Retry-After` (https://docs.novu.co/api-reference/rate-limiting.md).
- Plain `fetch` is a supported, documented path, not fringe: the API reference ships cURL samples for every endpoint, and the auth docs include a "Plain fetch" tab for the token route and recommend raw HTTP for languages without a token method in their SDK (PHP) (https://docs.novu.co/api-reference/events/trigger-event.md, https://docs.novu.co/platform/sdks/authenticate-subscribers).
- Max 100 recipients per single trigger (https://docs.novu.co/api-reference/events/trigger-event.md).
- Cancelling a pending/digest run: `DELETE`-style cancel via the returned `transactionId` (https://docs.novu.co/api-reference/events/cancel-triggered-event.md).

## 6. Browser auth

- Current mechanism: Novu-signed subscriber tokens (2026 direction; HMAC is deprecated). Your backend calls `POST /v2/subscribers/{subscriberId}/tokens` with `Authorization: ApiKey <NOVU_SECRET_KEY>`; Novu returns `{ token, expiresAt }`; the browser SDK exchanges the token for an Inbox session at `/v1/inbox/session` and opens the WebSocket (https://docs.novu.co/platform/sdks/authenticate-subscribers, https://docs.novu.co/api-reference/subscribers/create-a-subscriber-token.md).
- Algorithm/secrets: the token is minted by Novu's API, not signed locally — the only secret involved is the Novu secret key (`NOVU_SECRET_KEY`, server-only), plus the public `applicationIdentifier` in the browser. Request body accepts optional `expiresIn` (1–3600 s, default 3600 = one hour), `subscriber` profile fields, `context`, `topic` (https://docs.novu.co/platform/sdks/authenticate-subscribers).
- Expiry/renewal: the SDK renews automatically 60 s before expiry by re-POSTing your `tokenEndpoint` route; tokens live at most one hour; rotating the secret key does not revoke already-issued tokens (https://docs.novu.co/platform/sdks/authenticate-subscribers).
- This replaces the deprecated HMAC scheme: `subscriberHash` (HMAC of the subscriber id with the secret key) still works but "a hash never expires, carries no permissions, and can only be revoked by rotating your secret key" (https://docs.novu.co/platform/sdks/authenticate-subscribers, https://docs.novu.co/platform/sdks/authenticate-subscribers/migrate-from-hmac.md).
- Switching users in one browser (Cadence's dev panel): with tokens, the token decides the subscriber — call `novu.signIn()` / `useNovu().signIn()` after your session changes; `signOut()` drops session, cache and WebSocket; a `401` from your route signs the SDK out. `changeSubscriber()` is rejected in token mode. A page reload also works since the token route reads the current session cookie (https://docs.novu.co/platform/sdks/authenticate-subscribers, https://docs.novu.co/platform/sdks/javascript).
- Development environments accept a plain `subscriberId` with no token route by default (build-before-auth), and a dashboard toggle "Require signed subscriber tokens" lets you rehearse the token flow; new Production environments are locked to tokens (https://docs.novu.co/platform/sdks/authenticate-subscribers).
- Server-rendered first token supported via `initialToken` (https://docs.novu.co/platform/sdks/authenticate-subscribers).

## 7. SDKs

- Server (Node): `@novu/api` — current 3.22.0, published 2026-12-14 (https://www.npmjs.com/package/@novu/api, npm registry). Generated from https://github.com/novuhq/novu-ts; the OpenAPI spec declares license MIT, but the npm package metadata carries no explicit license field — treat the exact npm license as unverified (https://docs.novu.co/api-reference/events/trigger-event.md, npm registry).
- Client: `@novu/js` 3.22.0 and `@novu/react` 3.22.0, both published 2026-12-15, license ISC (npm registry). `@novu/react` peer-depends on `react`/`react-dom` and supports React 18/19 (https://www.npmjs.com/package/@novu/react, https://docs.novu.co/agents/channels/web-chat). Also `@novu/nextjs`, `@novu/react-native` 3.22.0 (https://github.com/novuhq/novu/releases).
- Headless hooks named in the question (`useNotifications`, `useUnreadCount`): the actual exports are `useNotifications` (list + pagination + realtime), `useCounts` (read/unread/unseen counts — this is the unread-count hook), `useNovu`, `usePreferences`, `NovuProvider` (https://docs.novu.co/platform/sdks/react, https://docs.novu.co/platform/inbox/headless-mode).
- The old `@novu/headless` package is no longer referenced anywhere in current docs — `@novu/js` is the documented headless client; `@novu/headless` appears legacy (unverified from primary sources whether deprecated on npm).
- Bundle size (third-party measurement, Bundlephobia, 2026-12-27): `@novu/js@3.22.0` ≈ 164 KB raw / ≈ 40 KB gzip; `@novu/react@3.22.0` ≈ 612 KB raw / ≈ 164 KB gzip because it bundles the prebuilt Inbox UI (Solid/Kobalte). For a UI-less integration, `@novu/js` is the lean path; React hooks still pull the heavy package (https://bundlephobia.com/api/size?package=@novu/js@3.22.0).
- Raw `fetch` is first-class: every endpoint is public REST with cURL examples; SDKs (Speakeasy-generated for 9 languages) are wrappers (https://docs.novu.co/api-reference, https://docs.novu.co/platform/sdks/server).

## 8. Local development and testing

- Novu Cloud is the only hosted offering; isolation is per-environment. Every org gets Development + Production environments with separate API keys; on Free, 2 environments (https://docs.novu.co/platform/developer/environments, https://novu.co/pricing).
- The Development environment is the de-facto sandbox: it accepts a plain subscriber ID with no token route (build-before-auth), and the dashboard has a "Test workflow" button that fires the workflow at a subscriber ID you type (https://docs.novu.co/platform/sdks/authenticate-subscribers).
- No Stripe-style test-mode identifiers were found in the docs (no `test_` keys, no magic subscriber IDs); the Development environment + separate keys is the entire isolation story. Unverified beyond absence: searched docs for "test mode"/"sandbox" identifiers, none documented.
- `npm run test` with no network and no API key: no vendor support. There is no documented offline mode, mock server, or in-memory emulator. The workable pattern is to keep Novu behind your own thin module (trigger function + token-mint function) and mock that boundary (e.g. msw stubs of `POST /v1/events/trigger` and `POST /v2/subscribers/:id/tokens`) in vitest. `@novu/js` is a browser SDK (needs browser-ish globals), so unit-testing it directly in Node is untested territory.
- The Novu Framework code-first workflow path (`@novu/framework`) requires a publicly reachable https bridge URL even in dev (tunnel), which conflicts with local-only dev without tunnels; use dashboard-created workflows instead (https://docs.novu.co/api-reference/events/trigger-event.md — bridgeUrl "must be a publicly reachable https URL — private or localhost addresses are rejected").
- Self-hosted Community Edition exists but is irrelevant to Cadence (no Docker locally, and self-hosting is not a requirement) (https://novu.co/pricing).

## 9. Data

- Delete APIs: `DELETE /v2/subscribers/{subscriberId}` removes the subscriber "along with associated messages, preferences, and topic subscriptions"; inbox notifications can be deleted individually or all at once (`Delete a notification`, `Delete all notifications`); messages can be deleted by `messageId` or `transactionId` (https://docs.novu.co/api-reference/subscribers/delete-a-subscriber.md, https://docs.novu.co/api-reference/subscribers/delete-all-notifications.md, https://docs.novu.co/api-reference/messages/delete-a-message.md).
- Export: no documented export/data-portability API was found in the full API reference (145 pages: events, subscribers, messages, topics, contexts, workflows, layouts, translations, environments, integrations — no export endpoint) (https://docs.novu.co/api-reference). Unverified: no first-party statement about data export tooling; only bulk *create* exists.
- Hosting region: US or EU chosen at signup, on every plan including Free; UK/SG/AU/JP/KR are Enterprise-only; API keys are region-bound and cannot self-migrate (https://novu.co/pricing, https://docs.novu.co/platform/additional-resources/security).
- Mandatory personal data: none beyond your chosen `subscriberId` string; email/phone/name/avatar are optional fields (https://docs.novu.co/api-reference/subscribers/create-a-subscriber.md). GDPR compliance on all plans; standard DPA; privacy policy and terms published (https://novu.co/pricing, https://novu.co/privacy/).

## 10. Project health

- Alive and very active: GitHub repo `novuhq/novu` — 40,545 stars, TypeScript, not archived, last push 2026-12-24; latest SDK releases `@novu/js`/`@novu/react`/`@novu/api` 3.22.0 published 2026-12-15 (12 days before this research), `@novu/framework` 2.15.1 on 2026-12-07; changelog entry "Integration Store v2" 2026-12-15 (https://api.github.com/repos/novuhq/novu, https://github.com/novuhq/novu/releases, https://www.novu.co/changelog/integration-store-v2).
- Not deprecated — the opposite: a major auth overhaul (signed subscriber tokens replacing HMAC) shipped across Nov–Dec 2026 releases, and docs gained an agents.md + docs search endpoint for AI agents (https://github.com/novuhq/novu/releases/tag/%40novu/js%40v3.22.0, https://www.novu.co/agents.md).
- Direction change to note: Novu now brands itself "open-source communication infrastructure for agents and products", split into Novu Notify (notifications, Cadence's use case) and Novu Connect (AI-agent messaging on Slack/Teams/WhatsApp/Telegram/email, launched June 2026; "Agent Inbox" Nov 2026). Novu Notify remains actively maintained, but the company's growth bet is agent communication (https://docs.novu.co/, https://www.novu.co/blog/agent-inbox, secondary: https://casestudies.chat/startups/w/novu-2026-agent-communication-infrastructure-bet).
- Open source, with a licensing nuance: the monorepo's GitHub license is "Other/NOASSERTION" (nonstandard), while the client packages are ISC on npm and the generated server SDK spec declares MIT (https://api.github.com/repos/novuhq/novu, npm registry, https://docs.novu.co/api-reference/events/trigger-event.md).
- Company status: private Tel Aviv startup (founded 2021; $6.6M seed May 2022; Series B June 2023; a $1.95M round Feb 2026 per CbInsights — secondary). PitchBook lists Novu as "Acquired by Union Group (Zurich), 01-Jan-2025" — secondary, contradicted by the product's continuous independent operation and releases through Dec 2026, and possibly a homonym mix-up; treat as unverified (https://www.prnewswire.com/news-releases/novu-raises-6-6-million-to-build-open-source-notification-infrastructure-for-developers-301544623.html, https://www.cbinsights.com/company/novu/financials, https://pitchbook.com/profiles/company/494776-09).

## What this means for Cadence

- Headless feed: easy. `NovuProvider` + `useNotifications`/`useCounts`/`useNovu` in React 19 (or `@novu/js` directly, 40 KB gzip) covers list, unread count, mark one/all read, archive, and page-back (`fetchMore`/`after` cursor). No vendor component required (https://docs.novu.co/platform/inbox/headless-mode).
- Arbitrary subscriber id, no email: native. `String(user.id)` as `subscriberId`; email optional everywhere including the trigger schema; display name optional via `subscriber.firstName` at trigger or token time (https://docs.novu.co/platform/concepts/subscribers).
- Browser auth for a switching user: matches Novu's model exactly. One small React Router server action (or resource route) wraps `POST /v2/subscribers/{id}/tokens` (with `@novu/api` or plain fetch); `tokenEndpoint` points at it; the dev panel's user switch maps to `novu.signIn()` (or a page reload). In Development you may even skip the route entirely — plain subscriber IDs work there (https://docs.novu.co/platform/sdks/authenticate-subscribers).
- Server trigger via plain fetch: fully supported — `POST /v1/events/trigger` with `Authorization: ApiKey <secret>` and `{ name, to: String(userId), payload }`; wrap it in one small module so vitest can mock it (https://docs.novu.co/api-reference/events/trigger-event.md).
- Testing: the one real cost. No offline/test-mode support — `npm run test` must mock the REST boundary around your own thin wrapper (msw or hand stubs); anything hitting Novu Cloud needs a real key and belongs outside the vitest suite. The Development-environment-without-tokens mode is for manual browser testing, not vitest (https://docs.novu.co/platform/sdks/authenticate-subscribers).
- Free-tier fit: 10K runs/month is far above a course demo's volume; watch the 5-workflow cap (one workflow per notification type) and the 30-day in-app retention (old demo notifications silently vanish); fan-out to admins costs 1 run per admin via a topic.
- Realtime: zero extra work — hooks update automatically; explicit events (`notification_received`, `unread_count_changed`) available for toasts/badges (https://docs.novu.co/platform/sdks/javascript).

## Open questions

- Whether the PitchBook "acquired by Union Group (Zurich), 01-Jan-2025" record refers to this Novu (novuhq / Noti-Fire Apps Ltd.) — secondary sources contradict; no first-party statement. What I tried: web search for acquisition/funding news; found only contradictory aggregator profiles and continuous first-party releases through Dec 2026.
- Exact npm license of `@novu/api` (package metadata omits a license field; the API spec says MIT; repo `novuhq/novu-ts` not inspected page-by-page).
- Raw WebSocket handshake protocol for hand-rolled clients (SDK-only socket use is the documented route).
- HTTP 402 as the exact over-limit response on Free (billing docs confirm the hard stop; 402 seen only in a secondary account check).
- Whether the legacy `@novu/headless` npm package is formally deprecated (absent from all current docs; npm status not checked directly).

## Sources

All accessed 2026-12-27.

- https://novu.co/pricing (pricing page, plan table, FAQs)
- https://docs.novu.co/ (docs home)
- https://docs.novu.co/llms.txt and https://docs.novu.co/_llms/notify.txt, https://docs.novu.co/_llms/api-reference.txt (docs indexes)
- https://docs.novu.co/platform/account/billing (billing, free-plan hard stop)
- https://docs.novu.co/platform/developer/limits (plan limits incl. inbox retention)
- https://docs.novu.co/platform/inbox/headless-mode (headless hooks)
- https://docs.novu.co/.mintlify/skills/inbox-integration/references/headless-inbox-examples.md (`@novu/js` headless examples, auto-WebSocket)
- https://docs.novu.co/platform/sdks/javascript (`@novu/js` API: notifications, counts, events, socket options)
- https://docs.novu.co/platform/sdks/react (`@novu/react` components/hooks)
- https://docs.novu.co/platform/sdks/authenticate-subscribers (subscriber tokens, token route, switching users, dev-environment behavior)
- https://docs.novu.co/platform/sdks/authenticate-subscribers/migrate-from-hmac.md (HMAC deprecation)
- https://docs.novu.co/api-reference/subscribers/create-a-subscriber-token.md (token endpoint)
- https://docs.novu.co/platform/inbox/prepare-for-production.md (tokens required, branding)
- https://docs.novu.co/platform/concepts/subscribers (subscriber identity, email optional, JIT)
- https://docs.novu.co/platform/concepts/topics (topic fan-out)
- https://docs.novu.co/api-reference/events/trigger-event.md (trigger REST, transactionId, OpenAPI schema)
- https://docs.novu.co/api-reference/idempotency.md (Idempotency-Key availability)
- https://docs.novu.co/api-reference/rate-limiting.md (60 RPS Free, headers)
- https://docs.novu.co/api-reference (v2 Inbox endpoints; deprecated v1 endpoints; no export endpoint)
- https://docs.novu.co/api-reference/pagination.md (cursor pagination)
- https://docs.novu.co/api-reference/subscribers/delete-a-subscriber.md (cascading delete)
- https://docs.novu.co/api-reference/messages/delete-a-message.md
- https://docs.novu.co/platform/additional-resources/security (region endpoints: wss://ws.novu.co, wss://eu.socket.novu.co)
- https://docs.novu.co/platform/developer/environments (dev/prod environments)
- https://www.npmjs.com/package/@novu/api, https://www.npmjs.com/package/@novu/react, https://www.npmjs.com/package/@novu/js (registry metadata: versions, dates, ISC)
- https://github.com/novuhq/novu + https://api.github.com/repos/novuhq/novu + https://api.github.com/repos/novuhq/novu/releases?per_page=5 (health, license NOASSERTION, releases)
- https://www.novu.co/changelog/integration-store-v2 (changelog Dec 2026)
- https://www.novu.co/blog/agent-inbox (Agent Inbox, Nov 2026)
- https://www.novu.co/agents.md
- https://bundlephobia.com/api/size?package=@novu/js@3.22.0 and https://bundlephobia.com/api/size?package=@novu/react@3.22.0 (third-party bundle measurement)
- https://www.prnewswire.com/news-releases/novu-raises-6-6-million-to-build-open-source-notification-infrastructure-for-developers-301544623.html (seed, 2022)
- https://www.cbinsights.com/company/novu/financials (secondary: 2026 round)
- https://pitchbook.com/profiles/company/494776-09 (secondary: contradictory acquisition claim)
- https://casestudies.chat/startups/w/novu-2026-agent-communication-infrastructure-bet (secondary: Connect launch timeline)
- https://kiyoru365g.blogspot.com/2026/12/novu-vs-svix-vs-knock-december-2026.html (secondary: HTTP 402 over-limit report)
