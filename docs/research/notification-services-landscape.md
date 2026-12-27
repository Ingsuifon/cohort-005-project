# Other notification services with a real free tier — a landscape scan for Cadence

- Researched: 2026-12-27; ticket: https://github.com/Ingsuifon/cohort-005-project/issues/6
- Scope: everything except Novu, Knock, MagicBell and SuprSend (covered by separate tickets). Primary sources only; anything not confirmed in an official source is marked "unverified" with what was tried.

## Verdict

Two candidates were evaluated against the ten criteria: **Courier** and **Engagespot**. OneSignal was scanned and disqualified (its "In-App Messages" are overlay popups, not a persistent feed), Stream Feeds was scanned and disqualified (realtime is server-side webhook/SQS, not browser-direct), and a handful of newer/smaller services (Notifly, Notibase, DockHive) were noted as leads but dropped for unverified project health.

**Courier deserves a place beside Novu, Knock, MagicBell and SuprSend** and is arguably the strongest fit of any service so far: a real free tier (10,000 sends/month, no card), a fully headless inbox (the docs explicitly support "build your own UI" from SDK data and actions, plus a framework-agnostic `@trycourier/courier-js` client), browser-direct WebSocket realtime, arbitrary string user ids with no email, and a clean scoped-JWT auth flow whose token route reads "the user ID from your backend's own session" — exactly Cadence's cookie-session/dev-panel shape. Inbox retention is 1 year on the free plan.

**Engagespot is a borderline runner-up**: its `@engagespot/core` headless library and WebSocket realtime pass the hard requirements, and its trigger API fans out to a `recipients[]` array in one call, but the free tier has real scars: 7-day feed retention, 2 team seats, 2 environments, vendor branding, and a much slower SDK release cadence (core lib last published May 2025, Node SDK Nov 2024). It could stand in as a fallback, not a first pick.

If the parent decision needs a field of five, **Courier is the fifth**.

## Considered and dropped

| Service | Why dropped (no free tier / no in-app feed / not headless / dead project / …) | Source |
| --- | --- | --- |
| OneSignal | No in-app feed: "In-App Messages" are overlay popups rendered by the mobile SDK ("It is not embedded in your app's layout"); no headless inbox feed API for the browser. | https://documentation.onesignal.com/docs/en/in-app-messages-setup |
| Stream (Activity Feeds) | Realtime is "via Webhook or SQS" — server-to-server, and Cadence accepts no inbound public webhooks; MAU-based pricing, feed free tier unclear. | https://getstream.io/activity-feeds/notification-feeds ; https://www.getstream.io/pricing/ |
| Notifly | Realtime in-app inbox exists (websocket + embeddable `Inbox` UI component), but pricing/plans, headless support and project health unverified — too new to score. Lead only. | https://notifly.io/docs/inbox (accessed 2026-12-27) |
| Notibase | Free tier with inbox + live messages exists per its own homepage, but very young project; company/health unverified. Lead only. | https://notibase.com/ (accessed 2026-12-27) |
| DockHive | Browser-push platform with a "live in-app inbox"; obscure project, health and SDK maturity unverified. Lead only. | https://docs.dockhive.io/push (accessed 2026-12-27) |
| Pusher Beams | Push-notification API only; no in-app inbox feed (secondary source). | https://www.softforja.com/blog/best-notification-software-for-developers (secondary, accessed 2026-12-27) |
| Fyno | Free trial (50k requests / 15 days), not a real free tier (secondary source). | https://www.softforja.com/blog/best-notification-software-for-developers (secondary, accessed 2026-12-27) |
| Pingram | Email/SMS bundles; no in-app inbox feed (secondary source). | https://www.softforja.com/blog/best-notification-software-for-developers (secondary, accessed 2026-12-27) |

## Candidate A: Courier (courier.com)

### Scorecard

| # | Criterion | Rating (Good / Partial / Bad / Unverified) | Note |
| --- | --- | --- | --- |
| 1 | Free tier | Good | Developer plan free, 10k sends/mo, no card, unlimited team; inbox kept 1 year |
| 2 | In-app feed, headless | Good | Documented "build your own UI" surface: feeds, unread count, read/unread/all, archive, pagination |
| 3 | Realtime | Good | Authenticated WebSocket (`wss://realtime.courier.io`), browser-direct, no vendor UI |
| 4 | Subscriber identity | Good | Arbitrary `user_id` string, email not required; nothing must pre-exist in Courier |
| 5 | Trigger API | Good | `POST /send`, template id or inline Elemental content, `Idempotency-Key` header, send not rate-limited |
| 6 | Browser auth | Good | Scoped JWT via `POST /auth/issue-token`, expiry set by us, per-user sign-in/sign-out |
| 7 | SDKs | Good | `@trycourier/courier` (Node), `@trycourier/courier-js` (headless), `@trycourier/courier-react` hooks; raw cURL shown for every endpoint |
| 8 | Local dev / testing | Partial | Test environment with own keys; no offline mode — vitest needs mocks |
| 9 | Data | Partial | 1-year inbox retention, US/EU regions; export/delete APIs unverified |
| 10 | Project health | Good | All SDKs published Dec 2026; closed-source platform, active docs |

### 1. Free tier
- Developer plan: free, 10,000 sends/month, includes journeys, broadcasts, MCP, CLI, all SDKs; unlimited team members. Going over 10,000 requires Business ($0.005/send, card required). https://www.courier.com/pricing.md ; https://www.courier.com/docs/workspaces/billing
- One send = one template to one recipient; multi-channel counts once; Courier Inbox has no fee of its own. https://www.courier.com/docs/workspaces/billing
- No credit card on Developer; "Adding a credit card to a Developer workspace moves it to Business." https://www.courier.com/docs/workspaces/billing
- Inbox message retention: 1 year, including archived, on every plan. https://www.courier.com/docs/in-app/how-the-inbox-behaves.md
- No watermark/branding in the inbox documented — unverified (nothing found in inbox docs; not explicitly promised either).
- Test-environment sends count toward the same quota. https://www.courier.com/docs/workspaces/billing

### 2. In-app feed, headless
- Docs define three build levels ending in "Custom UI — Build the entire interface from the SDK's messages and actions… Full control." https://www.courier.com/docs/in-app/inbox
- Full data/actions surface: `inbox.feeds` (per-feed messages + pagination state), `inbox.totalUnreadCount`, `readMessage`/`unreadMessage`, `readAllMessages`, `archiveMessage`/`archiveAllMessages`, `fetchNextPageOfMessages({datasetId})`, `setPaginationLimit`, `loadUnreadCountsForTabs`. Available in React hooks (`useCourier()`), and framework-agnostically via `CourierInboxDatastore` from `@trycourier/courier-ui-inbox`. https://www.courier.com/docs/in-app/build-a-custom-inbox.md
- Every InboxMessage carries messageId, title, body, preview, actions, `data` (the send's payload passes through), created, read, opened, archived, tags. https://www.courier.com/docs/in-app/build-a-custom-inbox.md

### 3. Realtime
- "Once a user signs in, the inbox opens a realtime connection. New messages appear live. Read, opened, and archived states sync across every device." https://www.courier.com/docs/in-app/how-the-inbox-behaves.md
- Mechanism is WebSocket: browser CSP must allow `wss://realtime.courier.io` and `wss://realtime.courier.com` — i.e. the browser connects straight to Courier, no vendor UI required. https://www.courier.com/docs/in-app/add-an-inbox.md
- Started headlessly via `inbox.listenForUpdates()`. https://www.courier.com/docs/in-app/build-a-custom-inbox.md

### 4. Subscriber identity
- "The `user_id` is yours… Use whatever your app already calls this user, such as a database id… Nothing has to exist in Courier first." Cadence's `String(users.id)` drops straight in. https://www.courier.com/docs/in-app/authenticate-users.md
- Send needs only `to: { user_id }` — no email, no profile. https://www.courier.com/docs/in-app/send-to-the-inbox.md
- Display name / avatar: the inbox renders title/body from the template; passing names/avatars is done via `data` and template markup — dedicated profile name/avatar fields unverified (searched inbox + auth docs; not found).
- Fan-out: one send per recipient; a bare `tenant_id` recipient "fans out to every member of the tenant" — notifying every admin means a loop or a tenant/list; exact inbox fan-out via lists unverified. https://www.courier.com/docs/in-app/send-to-the-inbox.md

### 5. Trigger API
- Server-side `POST https://api.courier.com/send` with `Authorization: Bearer` key; raw cURL documented alongside every SDK. https://www.courier.com/docs/in-app/send-to-the-inbox.md
- Templates referenced by `nt_` id or alias, with `data` for variables; a send also "accepts a bare Elemental element list" (ad-hoc content without a stored template). https://www.courier.com/docs/in-app/send-to-the-inbox.md ; docs agent note on https://www.courier.com/docs/in-app/inbox
- Idempotency: `Idempotency-Key` header replays the first response; supported in the Node SDK. https://www.courier.com/docs/sdk-libraries/node#idempotent-sends
- Rate limits: `POST /send` "is not rate-limited by request count"; body cap 6 MB; only a few management endpoints are limited. https://www.courier.com/docs/send/statuses#limits

### 6. Browser auth
- Backend mints a short-lived scoped JWT with the (server-only) API key: `client.auth.issueToken({ scope: "user_id:user_123 inbox:read:messages inbox:write:events", expires_in: "1 day" })`; client calls `signIn({ userId, jwt })`. https://www.courier.com/docs/in-app/authenticate-users.md
- Docs explicitly say to read the user from the backend's own session, never from the request — maps 1:1 onto Cadence's cookie session and the dev panel.
- Secrets: only the Courier API key on the server; the JWT is user-scoped and expires (omitting `expires_in` makes a never-expiring token — docs warn against it). SDKs do not auto-refresh; re-mint and re-signIn. https://www.courier.com/docs/in-app/authenticate-users.md
- Switching users in one browser: call `signOut()` then `signIn()` with the next user's token; sign-out clears credentials and disconnects the socket. https://www.courier.com/docs/in-app/authenticate-users.md

### 7. SDKs
- Node server SDK `@trycourier/courier` — v10.6.3, published 2026-12-21 (npm registry, https://registry.npmjs.org/@trycourier/courier, accessed 2026-12-27).
- Headless JS client `@trycourier/courier-js` (framework-agnostic `CourierClient`) — v3.7.5, published 2026-12-19 (https://registry.npmjs.org/@trycourier/courier-js, accessed 2026-12-27). React hooks `@trycourier/courier-react` — v9.3.13, published 2026-12-24 (https://registry.npmjs.org/@trycourier/courier-react, accessed 2026-12-27).
- Raw `fetch` is a supported path: every endpoint (send, issue-token) has a cURL example in official docs. https://www.courier.com/docs/in-app/authenticate-users.md
- Licence and bundle size: unverified (npm page fetch was blocked; GitHub licence not checked).

### 8. Local development and testing
- Workspaces have per-environment keys; a Test environment ships by default ("It's already set up in production and test"). https://www.courier.com/docs/in-app/send-to-the-inbox.md ; https://www.courier.com/docs/workspaces/environments.md
- Test-mode identifiers: none documented — unverified.
- No offline mode in docs; `npm run test` (vitest) cannot hit Courier without a key/network, so tests must mock the SDK or HTTP — same posture as the four services already researched. JWT minting itself requires a network call to `/auth/issue-token` (it is an API call, not local crypto).

### 9. Data
- Inbox retention 1 year; per-message expiry available (`message.expiry`). https://www.courier.com/docs/in-app/how-the-inbox-behaves.md ; https://www.courier.com/docs/in-app/send-to-the-inbox.md
- Hosting region: US default, EU datacenter with region-specific hosts; data-residency documented. https://www.courier.com/docs/in-app/authenticate-users.md
- Export/delete APIs for inbox items: unverified (searched inbox docs; only archive and expiry surfaced).
- Mandatory personal data: none — sends work with a bare `user_id`. https://www.courier.com/docs/in-app/send-to-the-inbox.md

### 10. Project health
- SDKs actively released: Node v10.6.3 (2026-12-21), courier-js v3.7.5 (2026-12-19), courier-react v9.3.13 (2026-12-24) (npm registry, accessed 2026-12-27).
- Pricing page and billing docs current (pricing page updated Nov 30, 2026). https://www.courier.com/pricing
- Platform is proprietary (SDKs open on GitHub `trycourier/*`); company status/funding: unverified.

### What this means for Cadence
Courier fits every hard constraint: headless custom UI is an officially supported tier, realtime is browser-direct WebSocket, identity is an arbitrary string id with no email, the free tier is real (10k sends, no card, 1-year retention), and the JWT flow is designed around "read the user from your own session" — which is exactly Cadence's dev-panel user switching. Tests still need mocks (no offline mode). It should be researched at the same depth as Novu/Knock/MagicBell/SuprSend and is the strongest new candidate this scan found.

## Candidate B: Engagespot

### Scorecard

| # | Criterion | Rating (Good / Partial / Bad / Unverified) | Note |
| --- | --- | --- | --- |
| 1 | Free tier | Partial | 10k event triggers/mo, but 2 seats, 2 environments, branding shown, 7-day feed retention |
| 2 | In-app feed, headless | Good | `@engagespot/core`: list, unreadCount, markRead/Unread, markAllAsSeen, delete, pagination |
| 3 | Realtime | Good | WebSockets via `engagespot.realTime.connect()`, no UI required |
| 4 | Subscriber identity | Good | Arbitrary userId string; email optional; `recipients[]` array fans out in one call |
| 5 | Trigger API | Partial | `POST /v3/notifications` + workflow identifier; ad-hoc content without a workflow unverified; no documented idempotency key |
| 6 | Browser auth | Partial | Default mode is unauthenticated (dev-ok); secure mode = RS256 JWT minted offline with a key pair |
| 7 | SDKs | Partial | Core lib good; Node SDK last published Nov 2024; licence/bundle unverified |
| 8 | Local dev / testing | Partial | 2 environments on free; no sandbox/test-mode identifiers documented |
| 9 | Data | Partial | 7-day retention on free; US/EU region; per-item delete; export unverified |
| 10 | Project health | Partial | Docs at 1.5.x; core lib May 2025, Node SDK Nov 2024; smaller company, status unverified |

### 1. Free tier
- "Launch — Free Forever, $0… Includes 10k event triggers/month. Unlimited channels, Unlimited workflows, 2-Way notifications, US/EU Region, Multi-tenancy." One trigger covers all channels for one recipient. https://engagespot.co/pricing
- Plan table: 2 team members and 2 environments on free ("Custom, Recipients, Unlimited, No.of Environments, 2, Unlimited, Team Members, 2"). https://engagespot.co/pricing
- Feed retention: 7 Days (Launch) vs 90 Days (Growth) vs Custom (Enterprise). https://engagespot.co/pricing
- Engagespot branding is present on free ("Remove Engagespot branding" listed only under Growth). https://engagespot.co/pricing — where the watermark renders is unverified; presumably the UI components, which Cadence would not use, but headless cleanliness is not confirmed.
- No credit card: "Create a free account… Send 10K notifications per month without any fees! No credit card required." https://engagespot.co/

### 2. In-app feed, headless
- `@engagespot/core` "wraps the REST API calls into easy to use functions for any Javascript app… doesn't provide any UI components." https://docs.engagespot.co/docs/sdks-n-libraries/frontend/using-javascript-core-api
- `NotificationList` exposes `unreadCount`, `totalCount`, `data[]`, `fetch(page, itemsPerPage)` (pagination) and `markAllAsSeen()`. https://docs.engagespot.co/docs/sdks-n-libraries/frontend/using-javascript-core-api
- Per item: `markAsRead()` (POST `/notifications/:id/click`), `markAsUnSeen()` (DELETE `/notifications/:id/views`), `markAsUnRead()` (DELETE `/notifications/:id/reads`), `delete()` (DELETE `/notifications/:id`). https://docs.engagespot.co/docs/sdks-n-libraries/frontend/using-javascript-core-api

### 3. Realtime
- Core library README: "Receive notifications in real-time using WebSockets"; `engagespot.realTime.connect()` / `disconnect()`, and `events.notificationReceive` for new items. https://www.npmjs.com/package/@engagespot/core (npm page excerpt, accessed 2026-12-27)
- Marketing/docs confirm "Realtime unread count and read/unread status management." https://docs.engagespot.co/docs/features/in-app-inbox/introduction
- Browser-direct, no vendor UI needed — the core lib has none.

### 4. Subscriber identity
- `userId` is "Any unique identifier to identify your app user" (docs use email or UUID — arbitrary strings allowed). https://docs.engagespot.co/docs/sdks-n-libraries/frontend/using-javascript-core-api
- Email not required for in-app; users can be created inline during a trigger ("Inline identification of users"). https://docs.engagespot.co/docs/features/workflows/sending
- Fan-out: `sendTo: { recipients: ["id1", "id2", ...] }` — notifying every admin is one call with an array. https://docs.engagespot.co/docs/features/workflows/sending
- Name/avatar fields on the user profile: unverified (not surfaced in the pages fetched).

### 5. Trigger API
- Server-side `POST https://api.engagespot.co/v3/notifications` with `X-ENGAGESPOT-API-KEY` / `X-ENGAGESPOT-API-SECRET` headers; Node SDK `client.send(...)`; supports `cancellationKey` (cancel a scheduled send) and `sendAt` scheduling. https://docs.engagespot.co/docs/features/workflows/sending
- Content lives in dashboard workflow templates; `data` fills template variables. Sending ad-hoc content without a stored workflow: unverified (not surfaced in docs fetched).
- Idempotency key: unverified — no equivalent of Courier's `Idempotency-Key` surfaced (searched the sending docs; only `cancellationKey`).
- Rate limits: unverified (not found in the docs pages fetched).

### 6. Browser auth
- Default non-secure mode: browser uses only the public API key + userId — "Any user in your app can guess the unique identifier of another user and thus read their messages." Perfect for a local demo, explicitly not for production. https://docs.engagespot.co/docs/features/in-app-inbox/authentication
- Secure mode: enable in console, download an RS256 private key, mint a user-scoped JWT (`sub: "user:<id>"`, `exp` 1 hour in the example) on the server with `@engagespot/node`'s `generateUserToken()` or plain `jsonwebtoken`. https://docs.engagespot.co/docs/features/in-app-inbox/authentication
- Secrets: API key + secret server-side; the signing private key is offline crypto — minting is unit-testable without network (unlike Courier's issue-token API call).
- Switching users in one browser: re-initialize the core client/component with the new userId + token. https://docs.engagespot.co/docs/sdks-n-libraries/frontend/nextjs/quick-start

### 7. SDKs
- Headless browser/client library `@engagespot/core` — v3.0.1, published 2025-05-09 (https://registry.npmjs.org/@engagespot/core, accessed 2026-12-27).
- Node backend SDK `@engagespot/node` — v1.7.0, published 2024-11-06 (~2 years before this scan) (https://registry.npmjs.org/@engagespot/node, accessed 2026-12-27).
- Raw `fetch` supported: the REST API is documented with headers and payloads (e.g. the cURL trigger example). https://docs.engagespot.co/docs/features/workflows/sending
- A separate React Hooks front-end exists alongside the prebuilt component. https://docs.engagespot.co/docs/sdks-n-libraries/frontend/react-hooks/get-started
- Licence and bundle size: unverified.

### 8. Local development and testing
- 2 environments on the free plan can serve as dev vs prod. https://engagespot.co/pricing
- No sandbox/test-mode identifiers or offline mode documented — unverified; vitest tests must mock HTTP exactly as with the other four services.
- The RS256 JWT minting is pure local crypto, so auth code is testable with no network. https://docs.engagespot.co/docs/features/in-app-inbox/authentication

### 9. Data
- Feed retention 7 days on Launch — items older than a week disappear; the weakest retention of any candidate in this comparison. https://engagespot.co/pricing
- Data region: US or EU selectable. https://engagespot.co/pricing
- Per-item delete exists in the core lib; bulk export/GDPR endpoints: unverified.
- Mandatory personal data: none beyond the identifier.

### 10. Project health
- Docs versioned 1.5.x with recent revisions; company actively marketing (blog, plugins). https://docs.engagespot.co/docs/features/in-app-inbox/authentication
- SDK cadence is slow: core/react-component May 2025, Node Nov 2024 (npm registry, accessed 2026-12-27). Third-party comparison also flags "Smaller SDK ecosystem than Knock or SuprSend" (secondary). https://www.softforja.com/blog/best-notification-software-for-developers
- Company status/funding: unverified.

### What this means for Cadence
Engagespot clears the hard bar — headless core library, browser WebSocket realtime, arbitrary ids, free tier with no card — but the 7-day free feed retention, 2-seat/2-environment limits, branding, and stale Node SDK make it a weaker fit than Courier for a product whose inbox should persist. The unauthenticated default mode is actually convenient for a local no-login demo (flip on HMAC/JWT if hardening), and `recipients[]` fan-out is nicer for notify-all-admins than Courier's per-user loop. A reasonable fallback, not the first pick.

## Open questions
- Courier: does the inbox offer message delete/export APIs, and is there any branding on free? (Not found in inbox docs; deeper API-reference pass needed.)
- Courier: how does one notify every admin cleanly — a loop of sends, a list, or a tenant fan-out? (Tenant fan-out is documented for `tenant_id` recipients; list→inbox behavior unverified.)
- Engagespot: is ad-hoc (no-workflow) content possible on the send API, and is there an idempotency key? Rate limits?
- Engagespot: where exactly does the free-tier branding render, and does it touch a headless integration?
- Notifly: worth a follow-up scan if it matures — it is the closest newer analogue to the four (websocket inbox, workflow engine), but pricing and health are unverified as of 2026-12-27.
- All: free-tier hard caps and overage behavior (what happens at send 10,001 without a card) are unpublished for both Courier and Engagespot.

## Sources

Accessed 2026-12-27 unless noted.

- Courier pricing: https://www.courier.com/pricing ; https://www.courier.com/pricing.md
- Courier billing/plans: https://www.courier.com/docs/workspaces/billing
- Courier inbox overview: https://www.courier.com/docs/in-app/inbox
- Courier custom inbox (headless surface): https://www.courier.com/docs/in-app/build-a-custom-inbox.md
- Courier add-an-inbox (SDKs, CSP/realtime hosts): https://www.courier.com/docs/in-app/add-an-inbox.md
- Courier JWT auth: https://www.courier.com/docs/in-app/authenticate-users.md
- Courier send-to-inbox (identity, tags, tenant, expiry): https://www.courier.com/docs/in-app/send-to-the-inbox.md
- Courier inbox runtime behavior (retention, realtime): https://www.courier.com/docs/in-app/how-the-inbox-behaves.md
- Courier idempotent sends: https://www.courier.com/docs/sdk-libraries/node#idempotent-sends
- Courier rate limits: https://www.courier.com/docs/send/statuses#limits
- Courier environments FAQ (send-to-inbox page): https://www.courier.com/docs/in-app/send-to-the-inbox.md
- npm registry (versions/dates): https://registry.npmjs.org/@trycourier/courier ; https://registry.npmjs.org/@trycourier/courier-js ; https://registry.npmjs.org/@trycourier/courier-react
- Engagespot pricing: https://engagespot.co/pricing ; https://engagespot.co/
- Engagespot in-app inbox intro: https://docs.engagespot.co/docs/features/in-app-inbox/introduction
- Engagespot authentication: https://docs.engagespot.co/docs/features/in-app-inbox/authentication
- Engagespot headless core lib: https://docs.engagespot.co/docs/sdks-n-libraries/frontend/using-javascript-core-api
- Engagespot core README (realtime/websockets): https://www.npmjs.com/package/@engagespot/core
- Engagespot workflow triggering: https://docs.engagespot.co/docs/features/workflows/sending
- Engagespot React Hooks: https://docs.engagespot.co/docs/sdks-n-libraries/frontend/react-hooks/get-started
- npm registry: https://registry.npmjs.org/@engagespot/core ; https://registry.npmjs.org/@engagespot/node ; https://registry.npmjs.org/@engagespot/react-component
- OneSignal in-app overview: https://documentation.onesignal.com/docs/en/in-app-messages-setup
- Stream Feeds: https://getstream.io/activity-feeds/notification-feeds ; Stream pricing: https://www.getstream.io/pricing/
- Notifly docs: https://notifly.io/docs/inbox ; Notibase: https://notibase.com/ ; DockHive: https://docs.dockhive.io/push
- Secondary (leads only, not relied on for facts): https://www.softforja.com/blog/best-notification-software-for-developers ; https://www.suprsend.com/post/best-in-app-notification-platforms ; https://freetier.wiki/services/courier ; https://www.gappsy.com/tools/courier
