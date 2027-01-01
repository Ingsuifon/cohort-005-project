# Knock's exact API surface for Cadence

- Researched: 2027-01-01; ticket: https://github.com/Ingsuifon/cohort-005-project/issues/10
- Builds on (does not repeat) the earlier scorecard: `docs/research/knock.md` on branch `research/knock` — plans, retention, data residency, company health live there. The ADR is `docs/adr/0013-send-in-app-notifications-through-knock.md`.

## Verdict

Every call Cadence needs has a **documented REST form with cURL examples**, plus a published OpenAPI spec (93 paths). One server call notifies one recipient: `POST /v1/workflows/{key}/trigger` with `Idempotency-Key` — exactly the catalog's `{kind}:{recipientId}:{recordId}` key (the docs' own example is `order-placed:user-123:order-456`). The browser reads `GET /v1/users/{id}/feeds/{channelId}` with the public key (+ optional signed token) and gets `data` passed through intact as plain text — so Cadence renders the bell from `FeedItem.data`, never from the HTML-rendered `blocks`. Realtime is a WebSocket the client SDK manages; the toast hook is `feedClient.on("items.received.realtime")`, whose payload already contains the freshly fetched items. `signUserToken` is a 20-line `jose` RS256 signing reproducible without the SDK. Testing: no injectable transport, but the client binds `globalThis.fetch` lazily, so a global stub keeps tests offline. Two changes since the scorecard: the socket now connects through a signed URL from an undocumented `POST /v1/sockets/connect`, and `messages.new` is marked legacy — use `items.received.realtime`.

Versions read for this report: `@knocklabs/client` **0.23.3** (2026-12-30), `@knocklabs/react-core` **0.17.3** (2026-12-30), `@knocklabs/node` **1.46.0** (2026-12-24), CLI docs and OpenAPI spec fetched 2027-01-01.

---

## 1. Triggering

**Endpoint:** `POST https://api.knock.app/v1/workflows/{key}/trigger` (EU region: `https://api.eu.knock.app/v1`; base URL is per-account region) ([api reference overview](https://docs.knock.app/api-reference/overview), [triggering via API](https://docs.knock.app/send-notifications/triggering-workflows/api)).

```bash
curl -X POST https://api.knock.app/v1/workflows/notification/trigger \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk_test_12345" \
  -H "Idempotency-Key: refund-request-raised:user_42:refund_abc" \
  -d '{
        "recipients": ["42"],
        "actor": "17",
        "data": { "title": "Refund approved", "body": "…", "link": "/courses/x" }
      }'
```

**Success (200):** `{"workflow_run_id": "<uuid v4>"}` — the run is asynchronous. Each recipient inside the run gets a derived workflow recipient run id ([trigger docs](https://docs.knock.app/send-notifications/triggering-workflows/api), [OpenAPI `/v1/workflows/{key}/trigger`](https://docs.knock.app/openapi.json)).

**Body** ([OpenAPI `TriggerWorkflowRequest`](https://docs.knock.app/openapi.json); field docs from the trigger page):

| Field | Notes |
| --- | --- |
| `recipients` * | array, required, max 1,000; each item is a string user id, an object ref `{id, collection}`, or a full inline-identified recipient |
| `data` | any JSON object; **10 MB limit**; strings > 1024 bytes are truncated *in logs only* |
| `actor` | string id / object ref / inline recipient; optional |
| `cancellation_key` | enables later `POST /v1/workflows/{key}/cancel` |
| `tenant` | optional |
| `settings.sandbox_mode`, `settings.skip_delay` | booleans, default false; see §5 |

**Auth header:** `Authorization: Bearer <secret key>` (`sk_…`); missing/incorrect key → `401` ([overview](https://docs.knock.app/api-reference/overview)).

**Idempotency** ([overview → Idempotent requests](https://docs.knock.app/api-reference/overview)):

- `Idempotency-Key` header, up to 255 chars. **Only `POST /workflows/:key/trigger` accepts it**; on any other endpoint it is ignored.
- 24-hour replay window; only `2xx` responses are cached — retrying after a `4xx`/`5xx` re-executes.
- Replayed responses carry `idempotent-replayed: true` and `original-x-request-id: <x-request-id of the first request>`.
- Identical params expected; a mismatched replay returns an error. The docs' own suggested key shape is `order-placed:user-123:order-456` — the same `{kind}:{recipientId}:{recordId}` pattern Cadence uses.

**Rate limits** ([overview → Rate limits](https://docs.knock.app/api-reference/overview), [feeds endpoint](https://docs.knock.app/api-reference/users/feeds/list_items)):

- Per-endpoint tiers, scoped by the key's environment (and additionally by user for signed tokens). Over the limit → `429 Too Many Requests`.
- Five tier values on the overview page: 1 / 5 / 60 / 200 / 1,000 requests per second. The tier *numbers* are stripped from the fetched markdown, so tier→value mapping is inferred from ordering (the 2026-12-27 scorecard read trigger as tier 5 = 1,000 rps under the same limitation).
- The trigger FAQ confirms no bulk-trigger endpoint; fan out via the `recipients` array or repeated calls ([trigger FAQ](https://docs.knock.app/send-notifications/triggering-workflows/api)).

**Failure response shape** ([overview → Errors](https://docs.knock.app/api-reference/overview); [OpenAPI `AuthenticationError`](https://docs.knock.app/openapi.json)) — every failed request returns `application/json` `{ "code", "message", "status", "type" }`, e.g.:

```json
{ "code": "api_key_missing", "message": "No valid API key provided", "status": 401, "type": "authentication_error" }
```

- `403` with `code: "default_grants_error"` when a public-key request needs a grant that is off ([security page](https://docs.knock.app/in-app-ui/security-and-authentication)).
- `422` with `code: "invalid_params"` (e.g. invalid email) ([docs corpus](https://docs.knock.app/llms-full.txt)).
- A path the API does not route returns a *different* shape: `{ "errors": { "detail": "404 Not Found" } }`. Branch on `code`, never on `message`.
- The OpenAPI spec documents only the 200 response for the trigger endpoint; per-endpoint error codes for trigger (e.g. unknown workflow key → 404) are **Unverified**.
- `notify()` should therefore log `status`, `code`, and `message`, and treat 404-with-`{"errors":{…}}` as "check the workflow key/path".

**Extra:** an undocumented-in-guides `POST /v1/notify` exists in the OpenAPI spec (operation `triggerWorkflow`, body `{name, recipients, actor, data, cancellation_key}`, response `result_id`). Nothing in the guide pages mentions it; Cadence should use the documented `/v1/workflows/{key}/trigger`.

**Node SDK form:** `await knock.workflows.trigger("notification", { recipients: ["42"], actor: "17", data })` ([trigger page](https://docs.knock.app/send-notifications/triggering-workflows/api)). Plain `fetch` is a first-class documented path (cURL is shown first).

## 2. Reading (feed)

All endpoints callable with the **public key** (`pk_…`) — the full table lives on the [security page](https://docs.knock.app/in-app-ui/security-and-authentication) with the grant each needs:

| Operation | Call | Grant |
| --- | --- | --- |
| List feed | `GET /v1/users/{user_id}/feeds/{channel_id}` | `feed/read` |
| Feed settings (branding) | `GET /v1/users/{user_id}/feeds/{channel_id}/settings` | `feed/read` |
| Mark one read/seen/archived/interacted | `PUT /v1/messages/{message_id}/{status}` | `message/update` (feed items also accept `feed/update`) |
| Unmark one | `DELETE /v1/messages/{message_id}/{status}` | `message/update` |
| Mark many | `POST /v1/messages/batch/{status}` — body `{ "message_ids": [...] }` | `message/update` |
| Mark/delete all on a channel | `POST /v1/channels/{channel_id}/messages/bulk/{action}` — actions: `seen, unseen, read, unread, archived, unarchived, interacted, archive, unarchive, delete`; body is a filter (`{}`, `{"archived":"include"}`, `{"engagement_status":"unread"}`, …); returns a `BulkOperation` polled via `GET /v1/bulk_operations/{id}` | `message/update`; `delete` needs `message/delete` |

([OpenAPI paths](https://docs.knock.app/openapi.json); batch body and bulk actions from the spec; bulk operation polling from [overview → Bulk endpoints](https://docs.knock.app/api-reference/overview).)

New-account default grants have `user/read`, `message/read`, `message/delete`, `schedule/read` **off** and everything else on — so list/mark-read work out of the box, but the bulk `delete` action would 403 until `message/delete` is enabled ([security page → Default grants](https://docs.knock.app/in-app-ui/security-and-authentication)).

**List request** ([endpoint reference](https://docs.knock.app/api-reference/users/feeds/list_items)) — `GET /v1/users/{user_id}/feeds/{channel_id}` with query params:

- `status`: `unread | read | unseen | seen | all`
- `source`: workflow key (filter by Kind — only meaningful with one workflow per Kind, see §7)
- `tenant`, `has_tenant`, `workflow_categories`, `trigger_data` (flat JSON string)
- `archived`: `exclude` (default) | `include` | `only`
- `mode`: `compact` | `rich` — **the raw endpoint defaults to `rich`; the SDK feed defaults to `compact`**
- `after`, `before`, `page_size` (1–50, default 50), `inserted_at.gt/.gte/.lt/.lte`, `exclude` (field paths)

**List response (200):** `{ entries: FeedItem[], page_info: { after, before, page_size, total_count ≤ 10,000 }, meta: { total_count, unread_count, unseen_count } }` — the badge-count object is under the **`meta`** key (the client reads `result.body.meta`; the docs call the type `FeedMetadata`). Unknown users yield an empty feed, not an error.

**`FeedItem`** ([api overview](https://docs.knock.app/in-app-ui/api-overview), [OpenAPI `UserInAppFeedResponse`](https://docs.knock.app/openapi.json), [client interfaces.ts](https://github.com/knocklabs/javascript/blob/main/packages/client/src/clients/feed/interfaces.ts)):

- `id`, `data` (the full workflow run data — see §7), `actors[]` (+ `total_actors`), `source: { key, version_id, categories }`, `tenant`, `read_at` / `seen_at` / `archived_at` / `clicked_at` / `interacted_at` / `link_clicked_at`, `inserted_at`, `updated_at`, `blocks[]`.
- `compact` mode omits `activities`/`total_activities`, truncates `actors` to one, and **drops nested arrays/objects from `data`** (flat string keys like Cadence's `title`/`body`/`link` survive).
- **There is no `action_url` field.** The link arrives in `blocks`: the template's "include click action" URL is rendered as a **text content block named `action_url`** (`{type: "text", name: "action_url", rendered: "<url>"}`), and button variants arrive as a `button_set` block with `buttons[].action`. Knock's own cell component reads `(blocksByName.action_url as TextContentBlock)?.rendered` and redirects after 200 ms ([NotificationCell.tsx in knocklabs/javascript](https://github.com/knocklabs/javascript/blob/main/packages/react/src/modules/feed/components/NotificationCell/NotificationCell.tsx)). Block types: `markdown` (has `rendered` = HTML + `content` = template), `text`, `button_set`.
- Attachments in trigger data are excluded from `data`/`activities` on this endpoint ([reference](https://docs.knock.app/api-reference/users/feeds/list_items)).

**Pagination:** cursor-based — pass `page_info.after` back as `?after=` to page forward (append), `before` to page backward (prepend); `fetchNextPage()` does this for you and appends to the store ([overview → Pagination](https://docs.knock.app/api-reference/overview); [feed.ts](https://github.com/knocklabs/javascript/blob/main/packages/client/src/clients/feed/feed.ts)).

**Rate limits:** the list endpoint is **tier 2**, and its limit is scoped per-user+per-environment even without a token; with a bare public key and no user token it is capped to **1 request/second shared across every client using that key** (`429` over that) ([endpoint reference](https://docs.knock.app/api-reference/users/feeds/list_items), [security page → Rate limits without a user token](https://docs.knock.app/in-app-ui/security-and-authentication)).

**SDK → REST mapping** (verified in `@knocklabs/client` source, `clients/feed/feed.ts` + `clients/messages/index.ts`): `feed.fetch()` → `GET /v1/users/{userId}/feeds/{feedId}`; `feed.markAsRead(item)` / `markAsSeen` / `markAsArchived` → `PUT /v1/messages/{id}/{status}`; `markAllAsRead`/`markAllAsSeen`/`markAllAsArchived` always go through the **batch** endpoint `POST /v1/messages/batch/{status}`; headless UIs must call `markAllAsSeen()` themselves when the feed opens ([headless docs](https://docs.knock.app/in-app-ui/react/headless/feed)).

## 3. Realtime

**Mechanism: WebSocket** (Phoenix under the hood), one event type on the wire ([api overview](https://docs.knock.app/in-app-ui/api-overview)):

> `new-message` — "Emitted when a new message is produced over an in-app channel. Will not contain the full message contents, but will include metadata about the updated badge counts. **Might be throttled.**"

**Connection establishment** (read from `@knocklabs/client@0.23.3` source — this is the part that changed since the scorecard):

1. The client `POST`s `{host}/v1/sockets/connect` with its credentials; the response is `{ url, expires_at, mode: "websocket" }` — a **signed WebSocket URL** ([gatewayTransport.ts](https://github.com/knocklabs/javascript/blob/main/packages/client/src/gatewayTransport.ts)).
2. Phoenix opens the WebSocket to that signed URL, appending its query string (which includes `api_key`, `user_token`, `vsn`, `branch_slug`) ([api.ts](https://github.com/knocklabs/javascript/blob/main/packages/client/src/api.ts)).
3. The feed subscribes to the Phoenix channel topic **`feeds:{channel_id}:{user_id}`**; several feed clients multiplex over one socket via per-client reference ids and the event's `attn` field ([socket-manager.ts](https://github.com/knocklabs/javascript/blob/main/packages/client/src/clients/feed/socket-manager.ts)).

`/v1/sockets/connect` is **not in the published OpenAPI spec** (checked all 93 paths) — treat it as SDK-private. The host is a `knock.app` subdomain chosen by the API; CSP must allow `connect-src https://*.knock.app wss://*.knock.app` (allowing only `api.knock.app` is not enough) ([security page → Errors establishing a real-time socket connection](https://docs.knock.app/in-app-ui/security-and-authentication)).

**Wire payload of `new-message`** ([socket-manager.ts](https://github.com/knocklabs/javascript/blob/main/packages/client/src/clients/feed/socket-manager.ts)):

```json
{
  "event": "new-message",
  "metadata": { "total_count": 0, "unread_count": 0, "unseen_count": 0 },
  "data": { "<feedClientReferenceId>": { "metadata": { "total_count": 3, "unread_count": 1, "unseen_count": 1 } } },
  "attn": ["<feedClientReferenceId>"]
}
```

Badge counts only — never the message. On receiving it, the SDK **refetches the feed itself** and then broadcasts store events ([feed.ts → broadcast on fetch](https://github.com/knocklabs/javascript/blob/main/packages/client/src/clients/feed/feed.ts)).

**Client-side events** ([feed/types.ts](https://github.com/knocklabs/javascript/blob/main/packages/client/src/clients/feed/types.ts)):

- `items.received.realtime` — fired only when a fetch was triggered by the socket; payload `{ event, items: FeedItem[], metadata }` where `items` are the newly fetched (new) items. **This is the Arrival Toast hook.**
- `items.received.page` — fired on every page fetch (including initial load).
- `messages.new` — **legacy**: "fired for all messages received, real-time or not", payload is the raw `FeedResponse`; source comment says "should be removed in a future version". Do not build new behaviour on it (the scorecard's `messages.new` → refetch suggestion is superseded — the refetch already happens inside the SDK).
- Also: `items.seen`, `items.read`, `items.unread`, `items.archived`, `items.all_seen`, `items.all_read`, `items.all_archived`, wildcards `items.received.*`, `items.*`.
- Socket lifecycle: reconnect with backoff (max 600 s); disconnects when a tab is hidden for 30 s unless `disconnectOnPageHidden: false` ([api.ts](https://github.com/knocklabs/javascript/blob/main/packages/client/src/api.ts), [socket behavior docs](https://docs.knock.app/in-app-ui/feeds/socket-behavior)).

**Expected latency:** no number is documented anywhere in the docs corpus — the only caveat is "Might be throttled" on `new-message`. **Unverified.**

## 4. Browser auth

**Two modes** ([security page](https://docs.knock.app/in-app-ui/security-and-authentication)):

- **Default (enhanced security off, per environment):** the public key alone authorizes requests "as any user"; most requests are accepted without a user token (bulk channel updates are limited to the current user). This is what a dev-panel user switcher wants.
- **Enhanced security mode (per environment, off by default):** requests without a signed user token are rejected. Recommended *before going to production*; the docs explicitly suggest keeping it off in the development environment while on in production. Nothing technical prevents enabling it **in development from day one** — it is an environment setting on the API & signing keys page, and each environment (including development) has its own signing key and grants.

**The token** ([security page](https://docs.knock.app/in-app-ui/security-and-authentication); algorithm verified in SDK source):

- RS256 JWT signed with an **application signing key** generated in the dashboard (Platform → API & signing keys, per environment; shown once, as base64-PEM single-line or PEM). Recommended env var `KNOCK_SIGNING_KEY`.
- Claims: `sub` (the user id — required), `iat`/`exp` recommended; optional UCAN-style `grants` + `explicit_grants` + `grants_version`.
- `signUserToken(userId, options)` in `@knocklabs/node` defaults to **3,600 s** expiry, header `{alg: "RS256", typ: "JWT"}`, payload `{sub, iat, exp: iat+expiresInSeconds, grants?, grants_version?, explicit_grants?, jti?}`; accepts a PEM or base64-encoded PEM key (base64 detected by the `LS0tLS1CRUdJTi` prefix); reads `process.env.KNOCK_SIGNING_KEY` when no key is passed ([tokenSigner.ts in knocklabs/knock-node](https://github.com/knocklabs/knock-node/blob/main/src/lib/tokenSigner.ts)).

**With `jose` and plain fetch — yes, exactly reproducible.** The SDK itself is `importPKCS8(key, "RS256")` + `new SignJWT(payload).setProtectedHeader({alg:"RS256", typ:"JWT"}).sign(key)` — ~15 lines with `jose` alone; the browser then sends `Authorization: Bearer pk_…`? No — the public key travels in the client config and the token is passed to `authenticate`/`KnockProvider`, which the SDK attaches to its requests (and to the socket connect query). A no-SDK client would send the public key + token per the same request shapes in §2 and the socket handshake in §3 — documented REST covers every data endpoint; only the socket handshake is undocumented. The public key is by design safe in client code ([overview → API keys](https://docs.knock.app/api-reference/overview)).

**Delivery to the client and switching users:**

- Backend signs in the loader/route and passes the token down (serialized on the user, or a small endpoint like the docs' `/api/knock-token`).
- `knockClient.authenticate({ id }, userToken)` or `<KnockProvider user={{id}} userToken={token}>`. Calling `authenticate` again with a new user/token tears down and **restarts the realtime connection**; `logout()` drops the API client and disconnects, and an `authStore` notifies subscribers of auth transitions ([knock.ts](https://github.com/knocklabs/javascript/blob/main/packages/client/src/knock.ts), [security page](https://docs.knock.app/in-app-ui/security-and-authentication)).
- `onUserTokenExpiring` fires **30 s before `exp`** (`timeBeforeExpirationInMs`, default 30,000, min delay 1 s); returning a new token re-authenticates automatically ([knock.ts](https://github.com/knocklabs/javascript/blob/main/packages/client/src/knock.ts), [security page → Handling token expiration](https://docs.knock.app/in-app-ui/security-and-authentication)).
- Note: `authenticate({id, …props})` defaults to `identificationStrategy: "inline"` — it upserts the user (`PUT /v1/users/{id}`) **from the browser** with any extra props (an `{id}`-only object sends an empty-properties identify). Pass `{ identificationStrategy: "skip" }` to avoid that request ([knock.ts](https://github.com/knocklabs/javascript/blob/main/packages/client/src/knock.ts)).
- Grants worth knowing for Cadence: `feed/read` + `feed/update` (or `message/update`) cover the whole bell; `explicit_grants: true` + just those two makes the token read/write-feeds-only ([security page → Limiting access](https://docs.knock.app/in-app-ui/security-and-authentication)).

## 5. Local development and testing

- **Environments:** dashboard toggle "Enable environments" (irreversible) adds an isolated **development** environment with its own data, keys, signing key, and default grants. Environment selection is purely by which key you send. Data (users, messages) never copies between environments; content (workflows) can be cloned or promoted ([environments](https://docs.knock.app/version-control/environments)).
- **No test-mode key prefixes** (`sk_test_` in docs examples is placeholder text only) — separation is by environment key ([environments](https://docs.knock.app/version-control/environments)).
- **`settings.sandbox_mode: true`** on the trigger: messages are generated and rendered but **not delivered to the underlying providers**; delivery status becomes `not_sent`; sandboxed messages **do not count toward usage** and are previewed in the dashboard. `settings.skip_delay: true` skips delay steps. Both mirror the dashboard test runner's toggles ([testing workflows](https://docs.knock.app/send-notifications/testing-workflows), [docs corpus → sandbox mode](https://docs.knock.app/llms-full.txt)).
  - Consequence for Cadence: with `sandbox_mode` the in-app message is "never sent", so it will **not appear in the recipient's feed** — sandbox exercises the API and template rendering, not the bell. To exercise the real integration (feed + toast), use **development-environment keys with a normal trigger**; the message then lands in the dev feed. Whether dev-environment messages draw down the same free 10,000 messages/month pool is not split out anywhere — **Unverified**.
  - The test runner runs the *last saved* workflow version; the **API trigger always uses the last committed version** — with CLI-pushed workflows, push with `--commit` before triggering via API ([testing workflows](https://docs.knock.app/send-notifications/testing-workflows)).
- **No offline emulator.** No mock server, no in-memory fake. `npm run test` must stub at the `fetch` boundary or fake the wrapper (see §7 Testing).
- **CLI** ([CLI overview](https://docs.knock.app/cli/overview), [workflow file structure](https://docs.knock.app/cli/workflow/file-structure)): `knock signup --force` creates a temporary account (deleted after 24 h unless claimed); `knock init` writes `knock.json`; `knock pull` / `knock push` move resources as files; `knock workflow new --key=… --steps=…` scaffolds; `knock workflow validate`; `knock workflow push … --commit -m "…"`; `knock workflow run … --recipients=user_1 --sandbox-mode` runs without delivering; `knock commit promote --to=production` promotes. Global flags `--service-token` / `--region`.
- **Seeding a development environment from files:** content — yes (push the same workflow files with `--environment=development`). User data — via REST `POST /v1/users/bulk/identify` (a `BulkOperation`) or one `PUT /v1/users/{id}` each ([OpenAPI](https://docs.knock.app/openapi.json)). There is no single documented "seed from file" command for data — the CLI moves *content*, not feed data.

## 6. Raw `fetch` versus SDK

| Capability | Documented REST? | Notes |
| --- | --- | --- |
| Trigger / identify / feed list / feed settings / mark one-many-all | **Yes** — every one has a guide page with cURL + a path in the OpenAPI spec ([api-reference](https://docs.knock.app/api-reference/overview)) | Server side can be plain `fetch` with zero vendor code |
| Realtime | **Partly** — the wire event (`new-message`) and CSP are documented, but the connect handshake (`POST /v1/sockets/connect` → signed URL → Phoenix channel protocol) is SDK source, not docs/OpenAPI | Browser side: use `@knocklabs/client` + `@knocklabs/react-core`; reimplementing Phoenix by hand is not worth it |
| User token signing | Yes (docs) + trivially reproducible with `jose` | `@knocklabs/node` optional server-side |

OpenAPI spec: `https://docs.knock.app/openapi.json` (OpenAPI 3.0.0, 93 paths, fetched 2027-01-01).

## 7. The ticket comment's extra groups

### Generic workflow (one workflow for every Kind)

- **Template:** the in-app channel step's template is a **markdown body plus an optional action URL**. As a CLI file: `workflow.json` with a `{ref, type: "channel", channel_key: "in-app-feed", template: {action_url, markdown_body@}}` step ([workflow file structure](https://docs.knock.app/cli/workflow/file-structure)). Syntax is **Liquid**: `{{ data.key }}`-style references over trigger data and `{{ actor.name }}`, `{{ vars.app_url }}` for actor/env vars (the CLI example renders `{{ page_name }}` — trigger data keys are in scope directly). One workflow keyed `notification` (or `in-app-notification`) with:
  - `markdown_body.md`: `{{ data.title }}` + `{{ data.body }}` (plain text in, one `markdown` block named `body` out),
  - `action_url`: `{{ data.link }}`.
- **`data` reaches `FeedItem.data` intact.** "All of the `data` in the workflow run scope will be included in the generated in-app message payload" ([api overview → Passing through data](https://docs.knock.app/in-app-ui/api-overview)). Flat string values survive `compact` mode (only nested arrays/objects are dropped) ([endpoint reference](https://docs.knock.app/api-reference/users/feeds/list_items)). `…`, `{placeholder}`-braces and `&` in data values are safe.
- **But `blocks[].rendered` is HTML.** The liquid render happens first, then the *whole* markdown body is rendered to HTML (`MarkdownContentBlock.rendered`); Knock's own toast example does `dangerouslySetInnerHTML` on it ([api overview → ContentBlock](https://docs.knock.app/in-app-ui/api-overview), [toasts page](https://docs.knock.app/in-app-ui/react/toasts)). So any markdown-ish characters in user-authored excerpts (`*`, `_`, `#`, backticks) **would** be interpreted if Cadence rendered `rendered`. **Decision: render the bell from `item.data.title` / `item.data.body` as plain text and take the link from `item.data.link`; ignore `blocks` entirely.** That also sidesteps the `action_url` text block entirely.
- **One workflow per Kind buys:** per-workflow recipient preferences (opt-out per workflow — preferences attach to workflow keys, not to data), feed filtering by `source` (workflow key) for per-Kind views, per-workflow trigger-frequency settings and analytics. None of these is in Cadence v1's catalog; per-Kind *filtering* remains possible via the `trigger_data` query param even with the generic workflow ([endpoint reference](https://docs.knock.app/api-reference/users/feeds/list_items)). The ADR's one-generic-workflow call stands; the cost is that Knock-side per-Kind opt-out is impossible without per-Kind workflows.

### Realtime for the Arrival Toast

- Hook **`feedClient.on("items.received.realtime", cb)`** — cb receives `{items, metadata, event}` where `items` are the already-refetched new `FeedItem`s. This is Knock's own documented toast pattern ([toasts page](https://docs.knock.app/in-app-ui/react/toasts)); the headless refetch is internal to the SDK, so observing the store event *is* observing the post-refetch state — no separate `messages.new` → manual refetch step, and no duplicate toast if you key the toast by `item.id` (the docs' example passes `{id: notification.id}` to the toaster).
- Do **not** use `messages.new`: it also fires on page loads and is marked legacy-for-removal in source ([feed/types.ts](https://github.com/knocklabs/javascript/blob/main/packages/client/src/clients/feed/types.ts)).
- Payload carries badge counts only on the wire; by the time `items.received.realtime` fires, the full items are in hand. Batched arrivals produce one event with `items.length > 1` — iterate.
- Latency: undocumented beyond "real-time" + "Might be throttled" ([api overview](https://docs.knock.app/in-app-ui/api-overview)). **Unverified.**

### Identify and trigger

- **Inline identification** (`recipients: [{id, name}]`) is a documented upsert executed *before* the workflow runs — no separate `PUT /v1/users/:id` needed ([trigger page → Identifying recipients inline](https://docs.knock.app/send-notifications/triggering-workflows/api)). Since Cadence's domain functions already resolve `users.id`, inline identify with `{id}` (name optional) per trigger is the simple path; a pre-flight `PUT /v1/users/{id}` only buys extra stored properties.
- **`actor`:** takes the same identifier forms as recipients; the docs say it records who performed the action, **links the actor to the in-app feed messages** (it shows up as `FeedItem.actors`), and excludes the actor from notifications when they are an object subscriber. It is a field on the trigger — no additional message or cost. It maps 1:1 onto the catalog's Actor (`users.id`). Caveat: the catalog's "never notify the Actor" invariant is *not* enforced by `actor` — passing `actor: "17"` with `recipients: ["17"]` still notifies user 17; Cadence must keep filtering recipients itself ([trigger page → Attributing the action](https://docs.knock.app/send-notifications/triggering-workflows/api)).
- **Idempotency-Key `{kind}:{recipientId}:{recordId}`:** exact fit — ≤255 chars, docs' example is the same composite shape, 24 h window, 2xx-only caching, replay marked with `idempotent-replayed: true` ([overview](https://docs.knock.app/api-reference/overview)). Because the key is **request-scoped**, Cadence's one-Recipient-per-Notification rule implies **one trigger request per Notification** (a `recipients` array would share one key across people). That is also what keeps repeats distinct, per the catalog's "idempotency, not collapsing".
- **Failure handling:** log `status` + `body.code` + `body.message`; `429` means back off (tier limit), `401`/`403` mean key/grant trouble, `4xx` responses are not idempotency-cached so a retry re-executes (§1). Never let one failure stop the batch.
- **`sandbox_mode` / `skip_delay`:** see §5 — sandbox for dashboard-preview-style checks and usage-free API exercise; normal dev-environment triggers for the real bell.

### Browser auth extras

- The jose reproduction, key formats, and defaults are in §4. Public key reaches the client as an env-exposed prop; the token via loader data or a small endpoint; refresh via `onUserTokenExpiring`.
- **Enhanced security mode in development from day one:** possible — it is a per-environment setting and each environment (incl. development) has its own signing key; the docs merely *recommend* off-in-dev/on-in-prod. Enabling it early costs one dashboard toggle plus the signing-key env var, and pairs well with `explicit_grants` tokens limited to `feed/read` + `feed/update`.
- User switching: `authenticate` re-call or `KnockProvider` prop change restarts the socket; `logout()` for the signed-out state (§4).

### Testing

- **No injectable transport.** `@knocklabs/client`'s `ApiClient` resolves its fetch via `globalThis.fetch.bind(globalThis)` at construction with no option to override; the socket's `createGatewayTransport({baseTransport, fetchConnectUrl})` is assembled inside `ApiClient`, not exposed through the public `Knock` constructor (options: `host`, `logLevel`, `branch`, `disconnectOnPageHidden`) ([api.ts](https://github.com/knocklabs/javascript/blob/main/packages/client/src/api.ts), [gatewayTransport.ts](https://github.com/knocklabs/javascript/blob/main/packages/client/src/gatewayTransport.ts), [knock.ts](https://github.com/knocklabs/javascript/blob/main/packages/client/src/knock.ts)).
- **But the fetch boundary is stubbable:** because the client binds `globalThis.fetch` *lazily at construction*, `vi.stubGlobal("fetch", …)` before constructing `Knock` (or importing the module under test) keeps every SDK call offline — no socket attempts happen until `authenticate`, and `logout`/never-authenticated instances make no calls. That makes the SDK path testable without the network, alongside mocking Cadence's own thin `notify()` wrapper.
- Raw REST behind Cadence's own wrapper remains the only *fully* controlled path (no SDK code under test at all) — consistent with the scorecard's recommendation. Both work; the wrapper is still the seam for offline tests.

### Left unverified in the earlier research — resolved

- **Bundle sizes** (bundlephobia was unreachable for the scorecard; bundlejs answered this time):
  - `@knocklabs/client@0.23.3`: **121 kB minified → 35.4 kB gzip** (esbuild browser bundle of the package entry, bundlejs.com measurement, 2027-01-01).
  - `@knocklabs/react-core@0.17.3`: bundlejs timed out on three attempts; raw `dist/esm` output is 332 kB (unminified, all modules). Minified+gzip **Unverified**; runtime deps are only `@knocklabs/client`, `@tanstack/react-store`, `date-fns`, `swr` (registry package.json).
  - `@knocklabs/node@1.46.0` (server-only, never shipped to the browser): 60.6 kB min / 19.5 kB gzip (bundlejs).
- **Knock branding on a self-rendered Free feed:** it is a real API surface, not just a UI detail. `GET /v1/users/{id}/feeds/{channelId}/settings` returns `{ "features": { "branding_required": true } }` ([OpenAPI `UserInAppFeedSettingsResponse`](https://docs.knock.app/openapi.json); wired through `useFeedSettings` in [react-core](https://github.com/knocklabs/javascript/blob/main/packages/react-core/src/modules/feed/hooks/useFeedSettings.ts)). Knock's prebuilt `NotificationFeed` renders a footer link — text "Powered by Knock", `href="https://knock.app?utm_source=powered-by-knock…"` — when that flag is true ([NotificationFeed.tsx](https://github.com/knocklabs/javascript/blob/main/packages/react/src/modules/feed/components/NotificationFeed/NotificationFeed.tsx)). Whether a fully hand-rolled UI is *required* to render an equivalent footer is a policy question the docs don't answer — **Unverified**; technically nothing injects branding into feed data.
- **Warehouse export on Free: no.** "Warehouse export is available exclusively with our Enterprise plan" ([warehouse export](https://docs.knock.app/integrations/extensions/warehouse-export)).
- **Workflow defined in code and pushed with the CLI: yes.** Workflows are files (`workflow.json` + per-step content files, JSON schema at `schemas.knock.app/cli/workflow.json`), created (`knock workflow new`), pulled, validated and pushed (`knock workflow push --all`, `--commit` to publish in one step) ([CLI overview](https://docs.knock.app/cli/overview), [file structure](https://docs.knock.app/cli/workflow/file-structure)). The generic workflow can therefore live in Cadence's repo. Remember: the API trigger uses the last **committed** version.
- **Dev environment seeded from a file:** content yes (CLI push targets `--environment=development`); recipient/feed data via REST bulk identify — no one-command file seed (§5).

## Where this contradicts or updates the earlier report / ADR

1. **Realtime connect handshake (scorecard §3).** The scorecard said the SDK connects browser-direct to `*.knock.app`. Since `@knocklabs/client` 0.23.x the client first fetches a signed URL from `POST /v1/sockets/connect` and only then opens the WebSocket; the endpoint is absent from the OpenAPI spec. CSP guidance unchanged. (§3)
2. **`messages.new` (scorecard §3 and ADR "refetches on every event").** Now explicitly legacy in source ("should be removed in a future version") and wrong for the toast; `items.received.realtime` is the event, and the refetch is already inside the SDK. (§3, §7)
3. **FeedItem action URL.** Neither report stated where the link lives: there is no `action_url` field on `FeedItem` — it is a text block named `action_url` (or a `button_set`). With data pass-through Cadence doesn't need it. (§2, §7)
4. **Warehouse export.** Scorecard left plan availability unverified; it is Enterprise-only. ADR consequence "bulk export is unverified on the free tier" can now read: unavailable on Free. (§7)
5. **`mode` defaults.** Raw endpoint defaults to `rich`; SDK feed defaults to `compact` — neither report noted the divergence; `compact` drops nested `data`, which matters if Cadence ever passes structured data. (§2)
6. **Package versions.** client 0.23.1 → **0.23.3** (2026-12-30), react-core 0.17.x → **0.17.3**, react 0.15.1 → **0.15.3**; `@knocklabs/node` unchanged at 1.46.0. (Verdict)
7. **No contradiction with the ADR.** Its five operative statements — REST trigger with the catalog's idempotency key, headless reads, socket-carries-badge-counts-then-refetch, no offline mode so tests mock the transport, branding caution on self-rendered UI — all hold, and §7 sharpens each.

## Still unverified

- `@knocklabs/react-core` minified+gzip size (bundlejs/bundlephobia unreachable after repeated attempts).
- Any numeric realtime latency figure, and how aggressive the `new-message` throttle is.
- Per-endpoint error codes for the trigger endpoint (unknown workflow key → expected 404; exact `code` string unknown — the error-codes reference page's table did not survive the markdown fetch; the `{code, message, status, type}` shape is verified).
- Rate-limit tier *number* → requests/second mapping (values 1/5/60/200/1,000 verified; tier labels stripped from the fetched tables; feeds list is documented tier 2, trigger tier 5 per the scorecard's earlier reading).
- Whether dev-environment (non-sandbox) messages consume the same free-tier 10,000 messages/month allowance as production.
- Whether a fully hand-rolled feed UI is contractually required to render the `branding_required` footer on Free.
- Whether sandboxed in-app messages are visible anywhere in the recipient's feed (docs say "never sent" for sandbox mode; the feed-invisibility consequence is derived, not stated).

## Sources

All accessed 2027-01-01 unless noted.

1. https://docs.knock.app/llms.txt and https://docs.knock.app/llms-full.txt — docs index and full corpus
2. https://docs.knock.app/openapi.json — OpenAPI 3.0.0 spec, 93 paths (trigger/notify/users/feeds/messages/channels schemas, `AuthenticationError`, `TriggerWorkflowRequest`, `UserInAppFeedSettingsResponse`, `MessageInAppFeedContent`)
3. https://docs.knock.app/api-reference/overview — auth, keys, rate-limit tiers, batch dedup, idempotency, pagination, error shape, bulk endpoints
4. https://docs.knock.app/send-notifications/triggering-workflows/api — trigger payload, actor semantics, inline identify, `$trigger_data`, settings, FAQ (1,000 recipients, no bulk trigger)
5. https://docs.knock.app/api-reference/users/feeds/list_items — feed list params, tier 2, FeedMetadata/FeedItem example
6. https://docs.knock.app/in-app-ui/api-overview — socket event, FeedItem/ContentBlock shapes, data pass-through
7. https://docs.knock.app/in-app-ui/security-and-authentication — public-key endpoint table, default grants, enhanced security mode, signing key, grants, token refresh, CSP, 1 rps public-key limit
8. https://docs.knock.app/in-app-ui/react/headless/feed — headless hooks, feed mode, mark-as-seen responsibility
9. https://docs.knock.app/in-app-ui/react/toasts — official `items.received.realtime` toast example
10. https://docs.knock.app/in-app-ui/feeds/socket-behavior.md — socket lifecycle, hidden-tab disconnect
11. https://docs.knock.app/in-app-ui/feeds/handling-interactivity — action URL handling, click statuses
12. https://docs.knock.app/send-notifications/testing-workflows — test runner, sandbox/skip delays, saved-vs-committed versions
13. https://docs.knock.app/version-control/environments — environments, per-env keys/grants, seeding/promotion rules
14. https://docs.knock.app/cli/overview and https://docs.knock.app/cli/workflow/file-structure — CLI commands, `knock.json`, workflow file format, push/commit/run
15. https://docs.knock.app/integrations/in-app/feeds — in-app templates, action URL variants, statuses, API response filters
16. https://docs.knock.app/integrations/extensions/warehouse-export — Enterprise-plan-only callout
17. https://docs.knock.app/developer-tools/api-keys — key types, per-environment keys
18. https://registry.npmjs.org/@knocklabs/client, …/react-core, …/node, …/react — versions 0.23.3 / 0.17.3 / 1.46.0 / 0.15.3 and dependency lists
19. https://github.com/knocklabs/javascript (tarball of `main`, 2027-01-01) — `packages/client/src/api.ts` (fetch binding, socket lifecycle), `src/gatewayTransport.ts` (`/v1/sockets/connect`), `src/knock.ts` (authenticate/logout/authStore, onUserTokenExpiring 30 s), `src/clients/feed/{feed,types,socket-manager,interfaces}.ts` (events, payload, FeedItem), `packages/react/src/modules/feed/components/NotificationCell/NotificationCell.tsx` (action_url block), `packages/react/src/modules/feed/components/NotificationFeed/NotificationFeed.tsx` (branding footer), `packages/react-core/src/modules/feed/hooks/useFeedSettings.ts`
20. https://github.com/knocklabs/knock-node (npm tarball 1.46.0) — `src/lib/tokenSigner.ts` (jose RS256, 3,600 s default, key formats, grants)
21. https://deno.bundlejs.com/badge?q=@knocklabs/client&badge=detailed and …/@knocklabs/node — minified/gzip measurements (bundlejs.com service)
