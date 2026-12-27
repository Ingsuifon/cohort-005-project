# MagicBell against Cadence's notification service criteria

- Researched: 2026-12-27; ticket: https://github.com/Ingsuifon/cohort-005-project/issues/4

## Verdict

**Conditional fit.** The API-level fit is excellent, but the React SDK has moved away from headless hooks and the company is very small.
1. Identity is exactly what Cadence needs: `user_external_id` is the documented, *preferred* identifier, email is optional, and the docs explicitly say to cast integer ids to string.
2. Everything Cadence needs headlessly exists in `magicbell-js` (`user-client` + `realtime` WebSocket), reachable straight from the browser with a User JWT the Cadence server signs in one line of HS256.
3. Free Builder tier ($0, 1,000 deliveries/mo, 1 project, unlimited users) covers a course demo; overage beyond 1,000 is billed, so keep volume low.
Caveats, not deal-breakers: the current `@magicbell/react` ships **UI components only** (old hooks package deprecated), so the feed client must be built on `magicbell-js`; SDKs are proprietary-licensed (source-available, not OSS); no test/sandbox mode — a project sends for real; retention and hosting region are unpublished; team is ~4 people, seed-stage.
No hard deal-breaker for Cadence's constraints. Free tier: **Builder — $0/mo, 1,000 deliveries/mo, 1 project, unlimited users and team members.**

## Scorecard

| # | Criterion | Rating | Note |
|---|-----------|--------|------|
| 1 | Free tier | Good | Builder $0: 1,000 deliveries/mo, 1 project, unlimited team/users; no branding restriction on pricing page; retention unpublished; card requirement unstated (secondary sources say none). |
| 2 | In-app feed headless | Good | Full REST surface on User JWT: list/paginate/filter, unread count, mark read/unread/seen, archive/unarchive, one and all. Via `magicbell-js/user-client` or raw fetch. |
| 3 | Realtime | Good | WebSocket `Realtime` client in `magicbell-js/realtime`, User JWT auth, auto-reconnect, browser-usable, no vendor UI required. |
| 4 | Subscriber identity | Good | `external_id` preferred identifier; email optional; integer→string guidance is explicit; fan-out via broadcast recipients (1–1000) or topic subscribers. |
| 5 | Trigger API | Good | `POST /v2/broadcasts` with Bearer Project JWT, ad-hoc title/content; `Idempotency-Key` header (24h cache); rate limit 500 req/min per IP. |
| 6 | Browser auth | Good | Server signs HS256 User JWT with project Secret Key; payload `{ user_external_id, api_key }`; email not needed; expiry chosen by us (example: 1y). |
| 7 | SDKs | Partial | `magicbell-js` v2.0.1 (project-client/user-client/realtime) is the headless path, browser+Node; raw fetch is first-class. `@magicbell/react` is UI-only now; proprietary licence. |
| 8 | Local dev & testing | Partial | No test mode or sandbox — every project sends real notifications; Builder has 1 project. JWT minting is testable offline; feed/realtime calls always hit the real API. |
| 9 | Data | Partial | `DELETE /users/{user_id}`, token deletion, events over API; no bulk notification export endpoint in the reference; retention and hosting region unpublished. |
| 10 | Project health | Partial | Alive and shipping (magicbell-js 2.0.1 on 2026-11-26; repo pushed 2026-12-18; marketing active through 2026-07) but ~4 employees, seed-stage, proprietary licence, v1 API deprecated and React SDK rewritten (breaking). |

## 1. Free tier

- Plans in 2026 are **Builder ($0/mo)**, **Startup ($249/mo)**, **Enterprise (custom)** — https://www.magicbell.com/pricing
- Builder includes: all integrations, **1,000 Deliveries/mo**, **1 Project**, Smart Delivery, **Unlimited Team Members**, **Unlimited Users** — https://www.magicbell.com/pricing
- A "delivery" counts **per channel per recipient**: 100 users × (in-app for all + email for 50) = 150 deliveries. In-app-only sending therefore maps 1 notification = 1 delivery — https://www.magicbell.com/pricing
- Exceeding the limit **bills per use** ("each additional delivery will be charged per use for the rest of the month") rather than hard-stopping — for Startup that is $0.0025/delivery; Builder overage pricing is not published. Zero-budget usage must stay under 1,000/mo — https://www.magicbell.com/pricing
- **No watermark/branding item appears on the pricing page**; the inbox is themed with CSS variables and there is no "remove branding" upsell tier. (A 2020 Product Hunt thread said paid plans could remove a "MagicBell tag" — superseded; historical.) — https://www.magicbell.com/pricing, https://www.magicbell.com/docs/libraries/magicbell-react, https://www.producthunt.com/products/magicbell (secondary/historical)
- **Environments are projects**, not plan features: quick-start says "Create projects for staging/production environments"; Builder gets 1 project — so on free you have one environment — https://www.magicbell.com/docs/quick-start, https://www.magicbell.com/pricing
- **Card required**: not stated on the pricing page. Third-party trackers say the Builder plan starts without a credit card (secondary) — https://toolstory.ai/tools/92647/magicbell-2/ (secondary), https://startupperks.co/programs/magicbell-free-plan (secondary)
- **Retention of in-app items is not published.** The privacy policy only has generic "as long as required" language; a competitor comparison (Sept 2026) lists MagicBell log retention as "Not published" — treat retention as **unverified** — https://www.magicbell.com/privacy-policy, https://www.suprsend.com/suprsend-vs-magicbell (secondary)

## 2. In-app feed, headless

- All feed operations are User-JWT REST endpoints under `https://api.magicbell.com/v2` — https://www.magicbell.com/docs/api/reference
  - List: `GET /notifications` — cursor pagination (`limit` default 50, `starting_after`, `ending_before`), filters `status` (`unseen|unread|read|archived`), `category`, `topic`
  - Unread count: `GET /notifications/unread/count` → `{"count": 5}`; supports category/topic filters
  - Mark one: `POST /notifications/{id}/read`, `/{id}/unread`, `/{id}/seen`, `/{id}/archive`, `/{id}/unarchive`
  - Mark all: `POST /notifications/read`, `/notifications/seen`, `/notifications/archive` (each filterable by category/topic)
  - Fetch one: `GET /notifications/{notification_id}`
- These map 1:1 onto Cadence's needs (list, unread count, mark one/all read, page back, archive) — https://www.magicbell.com/docs/api/reference
- Headless consumption path: the `magicbell-js` package is documented as the **"Browser/Node Client"** with a `user-client` entrypoint exposing a `NotificationsService` (`listNotifications`, `fetchUnreadNotificationsCount`, `archiveNotification`, `unarchiveNotification`, …) — https://www.magicbell.com/docs/libraries/magicbell-js
- **`@magicbell/react` no longer ships headless hooks.** Its exports are `context-provider`, `floating-inbox`, `inbox`, `inline-notification`, `log`, `slack-button`, `slackbot-button`, `toast-container`, `user-preferences`, `webpush-button`, `styles/*.css` (v1.14.0 package.json). The old hooks package `@magicbell/react-headless` (last publish 2026-03-20) is deprecated: "Please use `@magicbell/react` or `magicbell-js` instead." So `MagicBellProvider`/`useNotifications`/`useUnreadCount`-style hooks are **legacy**; Cadence must build its React layer on `magicbell-js` — https://cdn.jsdelivr.net/npm/@magicbell/react/package.json, https://www.npmjs.com/package/@magicbell/react-headless

## 3. Realtime

- Mechanism: **WebSocket**. The product page says "Notifications update live via WebSockets. No polling"; the SDK docs define a `Realtime` client "enables real-time notification delivery through WebSocket connections" — https://www.magicbell.com/inbox, https://www.magicbell.com/docs/libraries/magicbell-js
- API: `import { Realtime } from 'magicbell-js/realtime'; const realtime = new Realtime({ token: USER_JWT }); realtime.listen(cb); realtime.disconnect(); realtime.isListening()` with automatic reconnection — https://www.magicbell.com/docs/libraries/magicbell-js
- Usable without vendor UI: `Realtime` is a plain client class in the Browser/Node package; the deprecated hooks package required EventSource polyfills on RN, but the current client is WebSocket-based. The SuprSend comparison (secondary, Sept 2026) independently lists MagicBell realtime as "Over WebSockets" and headless access as "YES — Browser client" — https://www.magicbell.com/docs/libraries/magicbell-js, https://www.suprsend.com/suprsend-vs-magicbell (secondary)
- Reachable straight from the browser: it authenticates with the user-scoped JWT (safe to expose; the docs' own SSR example passes it into a client `<Provider token>`), and the In-App token API references an "Ably connection id" for realtime delivery, indicating managed realtime infra behind the WebSocket client — https://www.magicbell.com/blog/using-push-notifications-in-pwas, https://www.magicbell.com/docs/api/reference
- Note: the realtime client documented here pushes **new notifications**; deriving unread-count changes without refresh is possible from the same events plus the count endpoint (the legacy SDK exposed `notifications.new/read/read.all` events; current docs document the listen callback rather than an event catalogue) — https://www.magicbell.com/docs/libraries/magicbell-js, https://www.npmjs.com/package/@magicbell/magicbell-react/v/7.4.1 (legacy reference)

## 4. Subscriber identity

- MagicBell accepts two identifiers: **email** or **`external_id`**; "our preferred identifier for production usage" is `external_id`, which "is linked to your app's DB records (typically, the `user_id`)" — https://www.magicbell.com/docs/primitive/user
- Email is **not required**: `external_id` alone is a valid identity (User JWT payload requires "either `user_email` or `user_external_id`, or both"; the v2 `PUT /users` body marks `email` nullable) — https://www.magicbell.com/docs/api/authentication/user, https://www.magicbell.com/docs/api/reference
- Direct guidance for Cadence's schema: "If you use an integer to identify users, remember to cast it to a string before sending it to MagicBell" — https://www.magicbell.com/docs/primitive/user
- Name/avatar: users have first/last name and `custom_attributes` (no dedicated avatar field in the v2 user object); profile is optional — https://www.magicbell.com/docs/primitive/user
- Fan-out to several subscribers: one broadcast takes `recipients` (1–1000 items, each addressable by `external_id`) or "topics with subscribers" — notify every admin by listing their external ids — https://www.magicbell.com/docs/primitive/broadcast
- `external_id`, once set, is permanent and takes precedence over email when both are given — https://www.magicbell.com/docs/primitive/user

## 5. Trigger API

- Server-side REST: `POST https://api.magicbell.com/v2/broadcasts` with `Authorization: Bearer <Project JWT>`, JSON body `{ title (required), content?, action_url?, category?, topic?, custom_attributes?, recipients[], overrides }`. Plain `fetch` is fully supported: the API is Bearer-header JSON and the reference's own examples are curl; the docs say "All MagicBell SDKs and libraries handle this for you **if** you pass the token" — implying the token + fetch is the base path — https://www.magicbell.com/docs/api/reference, https://www.magicbell.com/docs/api
- The Project JWT is **created in the dashboard** ("Project Auth → New Token", with chosen expiry), not computed in code — so `fetch` needs a copied token string, no signing library — https://www.magicbell.com/docs/api/authentication/project
- Ad-hoc content vs templates: broadcasts carry title/content inline (ad-hoc). MagicBell also has Workflows (`PUT /workflows/{key}`, `POST /workflows/{key}/runs`) as JSON step lists (broadcast/wait/pause/abort) — templates are not required — https://www.magicbell.com/docs/api/reference
- Idempotency: `Idempotency-Key:` header supported ("If you attempt an operation twice or more, we will process only the first attempt"), first response cached **24 hours**; the broadcast body also accepts a client-supplied uuid `id` — https://www.magicbell.com/docs/api
- Rate limits: **500 requests/minute per IP address**; on limit, HTTP 429 and a 60-second block — https://www.magicbell.com/docs/api
- Delivery counting affects budget: each recipient × channel counts as a delivery against the 1,000/mo free allowance — https://www.magicbell.com/pricing

## 6. Browser auth

- Two token types: **Project JWT** (server, from dashboard) and **User JWT** (generated by Cadence's server, for user endpoints and the in-app inbox) — https://www.magicbell.com/docs/api
- User JWT: **HS256 signed with the project's Secret Key**; payload `{ user_email (nullable), user_external_id, api_key }` — "You must specify either `user_email` or `user_external_id`, or both." Secret is on Dashboard → User Auth; never expose it in the browser — https://www.magicbell.com/docs/api/authentication/user
- Expiry: set by the integrator; official example uses `expiresIn: '1y'` (jsonwebtoken). Short-lived tokens are compatible — expiry is not tied to email — https://www.magicbell.com/docs/api/authentication/user
- **The scheme does not depend on email at all**: Cadence mints `{ user_external_id: String(userId), api_key }` per request. Legacy v1 instead used `X-MAGICBELL-USER-EMAIL`/`X-MAGICBELL-USER-EXTERNAL-ID` + `X-MAGICBELL-USER-HMAC` headers (HMAC of email *or* id with the API secret) — that scheme is the **deprecated v1 API**; v2 JWT is the current path — https://documenter.getpostman.com/view/2269098/2sAYdhLAjv (legacy v1, labeled), https://www.magicbell.com/docs/api
- Switching users in one browser: regenerate the User JWT from the cookie session's `userId` on each request/load (an SSR loader can mint it); the client just receives a different token. The docs' Next.js SSR example does exactly this pattern with `user_external_id = userId` — https://www.magicbell.com/blog/using-push-notifications-in-pwas
- SSR-specific note: the PWA guide wraps the root layout server-side and passes the token into `<Provider token={userToken}>` — same shape Cadence's React Router 8 SSR would use (their example, not a React-Router-specific SDK) — https://www.magicbell.com/blog/using-push-notifications-in-pwas

## 7. SDKs

- **Node server SDK**: `magicbell-js` with two entrypoints — `magicbell-js/project-client` (`Client` with `broadcasts.createBroadcast`, users, etc., auth: Project JWT) and `magicbell-js/user-client`. Docs classify the package as "Browser/Node Client" — https://www.magicbell.com/docs/libraries/magicbell-js
- **Headless browser client**: same package, `magicbell-js/user-client` + `magicbell-js/realtime`. v2.0.1 exports only `./project-client`, `./realtime`, `./user-client` — https://cdn.jsdelivr.net/npm/magicbell-js/package.json
- **React**: `@magicbell/react` v1.14.0 is **UI components only** (Provider + Inbox/FloatingInbox/…); no hooks exports; depends on `magicbell-js`, `reconnecting-websocket`, `@floating-ui/dom`. The legacy hooks live in deprecated `@magicbell/react-headless` ≤5.5.1 — https://cdn.jsdelivr.net/npm/@magicbell/react/package.json, https://www.npmjs.com/package/@magicbell/react-headless
- **Licence: proprietary.** The repo's LICENSE is a MagicBell "License Agreement" granting a "limited, personal, non-exclusive, non-sublicensable, non-transferable license" to use the Software "solely … in connection with your internal use of MagicBell's embeddable notification inbox product". Not OSI open source; npm packages carry no SPDX license field; GitHub reports "NOASSERTION" — https://github.com/magicbell/magicbell-js/blob/main/LICENSE, https://registry.npmjs.org/@magicbell%2freact
- **Raw `fetch` is a supported path**: Bearer-token JSON REST; every reference example is plain HTTP; OpenAPI 3.1 spec is published — https://www.magicbell.com/docs/api, https://www.magicbell.com/docs/api/reference
- Other SDKs: CLI (`magicbell-cli`), Go client, plus Preact/Svelte/web-components UI packages — https://www.magicbell.com/docs/libraries
- Legacy npm package `magicbell` (v1 API key/secret client) still publishes (4.5.1, 2026-03-20) but is **not listed in the current docs SDK page** — treat as legacy — https://registry.npmjs.org/magicbell, https://www.magicbell.com/docs/libraries
- Bundle size: not measured in this pass (unverified); the React UI package is irrelevant to Cadence, and `magicbell-js/user-client`+`realtime` are the only imports Cadence would ship.

## 8. Local development and testing

- **No test mode / sandbox environment.** There are no `test_`/`live_` key prefixes in the docs and no test-mode identifiers; a competitor's hands-on comparison (Sept 2026) states plainly: "Test mode: NO — a test project sends for real" — https://www.magicbell.com/docs/api, https://www.suprsend.com/suprsend-vs-magicbell (secondary)
- Environment separation is by **project**, and Builder includes exactly 1 — so dev and demo share one real project (acceptable for Cadence: all "users" are fictional `users.id` rows anyway) — https://www.magicbell.com/pricing, https://www.magicbell.com/docs/quick-start
- Dashboard-driven testing is supported: "New Broadcast … lets you broadcast to users without having to use the API. It is a great way to test-drive MagicBell", plus an Events screen for delivery debugging — https://www.magicbell.com/docs/dashboard/broadcast
- `npm run test` with **no network and no key**: the only Cadence-side crypto is minting the HS256 User JWT — pure `jsonwebtoken` work, fully unit-testable offline (assert payload `{ user_external_id, api_key }`, algorithm, expiry). Everything else (feed REST, realtime) is remote; integration behavior cannot be exercised offline. Mocking the REST surface in vitest is straightforward because it is plain Bearer JSON — https://www.magicbell.com/docs/api/authentication/user
- There is no documented offline/emulator mode for the inbox or realtime client — **unverified possibility**, nothing found in docs — https://www.magicbell.com/docs

## 9. Data

- **Delete**: `DELETE /users/{user_id}` (Project JWT) removes a user; channel tokens (inbox, push, Slack…) have project-level `DELETE /users/{user_id}/channels/*/tokens/{token_id}` endpoints — https://www.magicbell.com/docs/api/reference
- **Export**: no bulk notification-export endpoint exists in the API reference. Delivery troubleshooting is available as events: `GET /events`, `GET /events/{event_id}` (Project JWT). A "Data export" is mentioned only in a third-party comparison — presence in the dashboard **unverified** — https://www.magicbell.com/docs/api/reference, https://www.suprsend.com/suprsend-vs-magicbell (secondary)
- **Hosting region**: not stated in the docs or pricing page (no region selection documented) — **unverified**. Privacy policy is generic (iubenda-generated), GDPR rights acknowledged (access, erasure) — https://www.magicbell.com/privacy-policy, https://www.magicbell.com/pricing
- **Mandatory personal data**: none beyond the chosen identifier — a user can exist with only `external_id`; email, names, phone numbers are all optional/nullable — https://www.magicbell.com/docs/api/reference, https://www.magicbell.com/docs/primitive/user
- Personal data collected by MagicBell *itself* (account-level): email, name, usage data, cookies — https://www.magicbell.com/privacy-policy

## 10. Project health

- **Alive and shipping**: `magicbell-js` 2.0.0/2.0.1 published 2026-11-25/26 (major bump); npm registry "modified" 2026-11-26; GitHub repo `magicbell/magicbell-js` last pushed **2026-12-18**; not archived — https://registry.npmjs.org/magicbell-js, https://api.github.com/repos/magicbell/magicbell-js
- `@magicbell/react` 1.14.0 last modified on npm 2026-07-29 (package created 2025-05); docs product pages and blog posts current through 2026 (PWA guide 2026-03-03, notification-system-design post 2026-03-25) — https://registry.npmjs.org/@magicbell%2freact, https://www.magicbell.com/blog/using-push-notifications-in-pwas
- **Company**: MagicBell, Inc., founded 2020, YC W21, seed-funded ($2.5M seed, Oct 2021; ~$4.5M total), private, team size ~3–10 (PitchBook/Tracxn: 4 employees as of Aug/Sep 2026). Not acquired, not shut down; product marketing active (LinkedIn posts July 2026; "Rising Star" mention Sept 2026) — https://www.ycombinator.com/companies/magicbell, https://pitchbook.com/profiles/company/459013-51 (secondary), https://tracxn.com/d/companies/magicbell/__ZqDKmL0S1_JKotyx8qy6rmr01YJNa1_gL2UaBQtpofk (secondary)
- **Direction change worth knowing**: cofounder Stephan Meijer announced (May 2026) he joined SupportBee as CTO while "still working part-time with MagicBell"; SupportBee now hosts MagicBell support (AWS Marketplace EULA contact → magicbell.supportbee.com) — same founder-adjacent ecosystem (Hana Mohan founded both), but it signals a very small team — https://www.linkedin.com/posts/s-meijer_excited-to-join-supportbee-as-cto-over-activity-7459529129927901184-xbhX (secondary), https://aws.amazon.com/marketplace/pp/prodview-lah4ycdylxlni (secondary)
- **Churn in the SDK surface** (relevant to any decision made on old material): v1 REST API (API-key/secret headers, per-user HMAC) is deprecated in favor of v2 JWT API; `@magicbell/react` was rewritten (hooks package deprecated 2025); realtime moved from the old Pusher/EventSource-era stack to the current WebSocket client. Anything designed against pre-2025 MagicBell docs is out of date — https://www.magicbell.com/docs/api, https://www.npmjs.com/package/@magicbell/react-headless, https://documenter.getpostman.com/view/2269098/2sAYdhLAjv (legacy, labeled)
- Not open source (proprietary SDK licence); the public repo exists to distribute SDKs, not as an OSS project — https://github.com/magicbell/magicbell-js/blob/main/LICENSE

## What this means for Cadence

- **Headless feed**: easy, but not through React hooks. Cadence renders its own panel and talks to MagicBell from the browser via `magicbell-js/user-client` (`listNotifications` with cursor pagination and `status` filters, `fetchUnreadNotificationsCount`, mark read/unread/seen/archive on one or all) or plain `fetch` with the Bearer User JWT — all endpoints are user-scoped and browser-safe by design. The vendor-UI packages (`@magicbell/react`, web components) are simply not installed.
- **Identity**: zero friction. `user_external_id: String(users.id)` is the documented best practice, email can be omitted everywhere (JWT payload, broadcast recipients, `PUT /users`), and the docs' own integer-cast warning matches Cadence's numeric ids exactly.
- **Browser auth for a switching user**: server-side helper `signUserJwt(userId)` (HS256, Secret Key, payload `{ user_external_id, api_key }`, short expiry) called from an SSR loader; the dev panel switching users just re-mints. No email anywhere in the scheme. Keep the Secret Key and Project JWT in env vars.
- **Realtime**: one import (`magicbell-js/realtime`), `new Realtime({ token })`, `listen()`, auto-reconnect. Live unread-count updates need a small client reducer (bump on new-notification event, refresh count on read) since the current docs document a listen callback rather than the legacy per-event catalogue.
- **Testing with no key/network**: offline vitest coverage is realistic for the JWT minting and for any Cadence-side client wrapper (mock `fetch`); there is no vendor sandbox, so anything e2e hits the real free project. Manual demo flows are the practical verification path; budget 1 notification = 1 delivery per in-app send against the 1,000/mo allowance.
- **Risks to record**: (a) proprietary SDK licence — fine for Cadence's internal use, but it means no OSS reuse assumptions; (b) the team is ~4 people and one cofounder has partly moved on — vendor-risk posture should assume slower fixes; (c) breaking churn is real (hooks package, v1 API) — pin exact SDK versions; (d) retention of feed items is unpublished — irrelevant for a demo, but don't promise archival behavior beyond what the API returns.

## Open questions

- **Retention of in-app notifications** on the free tier: not published anywhere primary; the competitor comparison also lists it as "Not published". Could only be confirmed by asking support or observing.
- **Hosting region / data residency**: not stated in docs or pricing. Unverified.
- **Builder-plan overage billing**: pricing FAQ says overage is charged per use, but no per-delivery price is published for Builder (only Startup's $0.0025). Whether Builder hard-stops or bills at some rate is unverified.
- **Credit card at signup**: pricing page is silent; only secondary sources say none is needed. Unverified from a primary source.
- **Realtime event granularity** in the current client: docs document `realtime.listen(cb)` for new notifications; whether read/unread events of other sessions also arrive (as the legacy SDK's `notifications.read*` events did) is not documented in the v2 docs — needs a live test.
- **"Data export" in the dashboard**: mentioned by a secondary source; not confirmed on MagicBell's own docs.
- **Bundle size** of `magicbell-js/user-client`+`realtime` for the browser: not measured in this pass.

## Sources

Accessed 2026-12-27 unless noted.

Primary (MagicBell first-party):
1. https://www.magicbell.com/pricing — plans, delivery counting, overage, FAQ
2. https://www.magicbell.com/docs/api/authentication/user — User JWT: payload, HS256 Secret Key, expiry example, email vs external_id
3. https://www.magicbell.com/docs/api/authentication — two-token model, Bearer usage
4. https://www.magicbell.com/docs/api/authentication/project — Project JWT creation, expiry, discard
5. https://www.magicbell.com/docs/api — v2 base URL, errors, rate limit (500 req/min per IP), Idempotency-Key (24h), OpenAPI 3.1
6. https://www.magicbell.com/docs/api/reference — v2 endpoints: broadcasts, notifications (list/count/read/unread/seen/archive), users (PUT/DELETE), tokens, events
7. https://www.magicbell.com/docs/libraries/magicbell-js — Browser/Node client: ProjectClient, UserClient, NotificationsService, Realtime (WebSocket) usage
8. https://www.magicbell.com/docs/libraries/magicbell-react — React UI components, theming, no hooks
9. https://www.magicbell.com/docs/primitive/user — email vs external_id, integer→string, upserts, profile fields
10. https://www.magicbell.com/docs/primitive/broadcast — broadcast schema, recipients 1–1000, ad-hoc content
11. https://www.magicbell.com/docs/primitive/notification — notification lifecycle/states
12. https://www.magicbell.com/docs/quick-start — identifier choice, dashboard test broadcast, projects-as-environments
13. https://www.magicbell.com/docs/dashboard/broadcast — dashboard New Broadcast for testing
14. https://www.magicbell.com/inbox — free-plan FAQ, "Real-Time by Default … WebSockets"
15. https://www.magicbell.com/privacy-policy — retention language, GDPR rights, account data collected
16. https://www.magicbell.com/blog/using-push-notifications-in-pwas — SSR example: server-minted JWT with `user_external_id` = user id, passed to client provider (published 2026-03-03)
17. https://github.com/magicbell/magicbell-js — repo state; https://github.com/magicbell/magicbell-js/blob/main/LICENSE — proprietary licence text
18. https://registry.npmjs.org/@magicbell%2freact + https://cdn.jsdelivr.net/npm/@magicbell/react/package.json — v1.14.0, exports map (UI-only), deps, dates
19. https://registry.npmjs.org/magicbell-js + https://cdn.jsdelivr.net/npm/magicbell-js/package.json — v2.0.1 (2026-11-26), exports (project-client/user-client/realtime)
20. https://www.npmjs.com/package/@magicbell/react-headless — deprecation notice ("use @magicbell/react or magicbell-js"), legacy hooks surface
21. https://registry.npmjs.org/magicbell — legacy server package 4.5.1 (2026-03-20)

Secondary / legacy (labeled):
22. https://documenter.getpostman.com/view/2269098/2sAYdhLAjv — deprecated v1 API: X-MAGICBELL-API-KEY/SECRET headers, user email/external-id HMAC headers
23. https://www.suprsend.com/suprsend-vs-magicbell — competitor hands-on (Sept 2026): corroborates headless browser client, WebSocket realtime, no test mode, no branding tier, retention unpublished
24. https://www.ycombinator.com/companies/magicbell — YC W21, active, team 4
25. https://pitchbook.com/profiles/company/459013-51 — seed $2.5M, private, ~4 employees (secondary)
26. https://tracxn.com/d/companies/magicbell/__ZqDKmL0S1_JKotyx8qy6rmr01YJNa1_gL2UaBQtpofk — funding/team (secondary)
27. https://www.linkedin.com/posts/s-meijer_excited-to-join-supportbee-as-cto-over-activity-7459529129927901184-xbhX — cofounder's May 2026 move, part-time at MagicBell (secondary)
28. https://www.producthunt.com/products/magicbell — 2020 branding/tag removal remarks (historical, superseded)
29. https://aws.amazon.com/marketplace/pp/prodview-lah4ycdylxlni — support/eula contact now under magicbell.supportbee.com (secondary)
30. https://toolstory.ai/tools/92647/magicbell-2/ and https://startupperks.co/programs/magicbell-free-plan — free plan without credit card (secondary only)
