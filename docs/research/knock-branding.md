# Whether a self-rendered Free feed must show Knock branding

- Researched: 2027-01-01; ticket: https://github.com/Ingsuifon/cohort-005-project/issues/18
- Builds on (does not repeat) `docs/research/knock-api.md` on branch `research/knock-api`, which established the API facts: the feed settings endpoint returns `features.branding_required`, and Knock's prebuilt `NotificationFeed` renders a "Powered by Knock" footer when it is true. This report answers the remaining policy question: is a **self-rendered** feed required to show it?

## Verdict

**Not stated — no first-party source requires a self-rendered feed to display Knock branding.** The terms of service and acceptable use policy contain no branding or attribution obligation; the docs corpus never mentions the `branding_required` flag, a feed footer, or "removing Knock branding" at all; and the only consumer of the flag anywhere in Knock's published code is Knock's own prebuilt component library, which uses it to decide whether to render its own footer. The one place the expectation is articulated is the **pricing page**, which sells "**Remove Knock branding**" as a feature unlocked on the Starter and Enterprise plans (Free: No). That prices the removal — it does not state that a custom UI must render the footer, and no consequence for omitting it is stated anywhere (ToS, AUP, pricing FAQ, docs). The ticket's prior "Unverified" item ("whether a fully hand-rolled feed UI is contractually required to render the branding_required footer") resolves to: **no contractual clause found in any first-party source**.

## 1. Is a self-built feed required to display Knock branding?

### Pricing page — the only place the expectation is stated

https://knock.app/pricing (fetched as markdown from https://knock.app/pricing.md, 2027-01-01; identical content served at the HTML page):

- The Free plan's own section says nothing about branding. Its feature list is: "Unlimited stored profiles / Unlimited workflows / Unlimited broadcasts / Unlimited in-app guides / Unlimited delivery channels / Unlimited team members / Built-in multi-tenancy" — no branding sentence anywhere.
- Branding appears exactly twice, both attaching it to **paid** plans:
  - The Starter plan's plus-list: "**Everything in Free, plus...** — Remove Knock branding — Email client previews — Priority email support"
  - The compare-plan table, row "**Remove Knock branding**" under the "**In-app feeds**" feature group: **Free: No · Starter: Yes · Enterprise: Yes**

That is the entire first-party articulation: removal is a paid unlock. No page states that a Free-plan customer who builds their own UI must render an equivalent footer. (Knock serves canonical markdown for agents — the fetched page carries front matter `title: "Pricing | Knock"`, `url: https://knock.app/pricing`.)

### Terms of service — no branding clause

https://knock.app/legal/terms-of-service ("Last updated: December 15, 2026", Knock Labs, Inc.). The full text was read; the words "branding", "attribution", and "powered by" do not appear as obligations. What it does say that touches the question:

- Service description treats the headless path as a first-class offering, not a degraded one:

  > "Our service is an API and dashboard used to send multi-channel notifications to your users. […] One of the channels we can send notifications to is our in-app feed channel, which we make available via our Knock Feed API as well as through our open-source in-app feed components, which are powered by the Knock Feed API."

- The only Free-plan obligation in the entire ToS is about **usage fees**, not branding:

  > "**Fees**: If your usage exceeds the amount set on our Free plan, you agree to pay the fees set forth on the Knock pricing page (currently located at: <https://knock.app/pricing>) for the usage incurred in that billing period"

- The trademarks section points the other way — it restricts Knock's marks rather than mandating their display:

  > "Nothing in these Terms of Service or the Service should be construed as granting, by implication, estoppel, or otherwise, any license or right to use any of Knock Trademarks displayed on the Service, without our prior written permission in each instance."

### Acceptable use policy — no branding clause

https://knock.app/legal/acceptable-use-policy ("Last updated: March 4, 2026"; full text read). Its sections are spam and unsolicited communications, phishing and fraudulent communications, SMS and mobile communications, and prohibited content. The only "brand" requirement is about **your** brand in **your** messages, under SMS rules:

> "**Sender identification.** Messages must clearly identify your brand as the sender, as required by applicable law or carrier guidelines."

No attribution, footer, or "Powered by" requirement exists in the AUP.

### Docs (docs.knock.app) — the flag is not documented at all

From the full docs corpus, https://docs.knock.app/llms-full.txt (3.3 MB, 183 hits for "branding", fetched 2027-01-01):

- The string `branding_required` appears **zero** times in the docs corpus — it exists only in the OpenAPI spec (§2 below) and SDK source. There is no "removing branding" page, no "Powered by Knock" feed documentation, no plan-limits page mentioning branding.
- The docs' own plans page (https://docs.knock.app/manage-your-account/knock-plans) opens:

  > "Knock offers a Free plan (formerly known as our Developer plan) and two paid plans, Starter and Enterprise. Most features are available across all three plans, with a small set reserved for Enterprise customers only. See our pricing page for the full feature comparison."

  Its "Enterprise features" list (per-tenant branding, translations, SAML, warehouse export, …) does **not** include removing Knock branding, and the page never mentions Knock's branding requirement at all.
- The only "Powered by Knock" mention in the whole corpus is an **email** FAQ ("Why am I seeing multiple 'Powered by Knock' branding references in my email messages?" — answer: you double-wrapped your template in HTML), i.e. Knock places that branding inside its own rendered email layouts and documents it as a rendering detail.
- The docs "Branding" page (https://docs.knock.app/template-editor/branding) is about the customer's **own** branding ("Account members with `admin` or `owner` roles can set branding for an account under the **Settings** > **Branding** page in the Knock dashboard. From here, you can set the logo, icon, primary color, and primary contrast color.") — unrelated to Knock's own footer.

### Blog

The sitemap (https://knock.app/sitemap-0.xml, fetched 2027-01-01) contains no post about the free plan or branding (title search for blog URLs matching pricing/free/brand/plan returned only an unrelated engineering post). No blog evidence either way.

## 2. What Knock's own prebuilt UI shows when `branding_required` is true

Read from the `knocklabs/javascript` repo, `main` tarball fetched 2027-01-01.

**Web (`@knocklabs/react`) — `NotificationFeed.tsx`** (packages/react/src/modules/feed/components/NotificationFeed/NotificationFeed.tsx:80-81, 161-168):

```tsx
const poweredByKnockUrl =
  "https://knock.app?utm_source=powered-by-knock&utm_medium=referral&utm_campaign=knock-branding-feed";
…
{settings?.features?.branding_required && (
  <div className="rnf-notification-feed__knock-branding">
    <a href={poweredByKnockUrl} target="_blank">
      {t("poweredBy") || "Powered by Knock"}
    </a>
  </div>
)}
```

- **What**: plain text "Powered by Knock" (translation key `poweredBy`, default English "Powered by Knock"; the docs' `I18nContent` page lists "`poweredBy` (`string`) - Powered by text."), as a link to the UTM-tagged URL above, opened in a new tab. **No logo, no image** — on web it is text only.
- **Where**: rendered **once, at the bottom of the feed container** (a footer div after the item list), not per item. `NotificationFeedPopover` wraps `NotificationFeed` (NotificationFeedPopover.tsx:110 `<NotificationFeed {...feedProps} />`), so a popover surface shows the footer, and a full-page inbox built on `NotificationFeed` shows it too — **one instance per rendered feed**, which is how Knock's own components answer "popover and page": each surface that renders a feed gets one footer at its bottom.
- **Toast**: **no branding anywhere in the toast components.** A repo-wide grep for "branding" across all `.ts`/`.tsx`/`.css` sources hits only the two NotificationFeed components, the `useFeedSettings` hook, and the feed stylesheet. Knock's own documented toast pattern (`items.received.realtime` + Toaster, docs.knock.app/in-app-ui/react/toasts) renders no branding — by Knock's own practice, a transient toast is **not** a branding surface.

**React Native — same gate, icon instead of link** (packages/react-native/src/modules/feed/components/NotificationFeedComponents/NotificationFeed.tsx:164-167):

```tsx
{settings?.features?.branding_required && (
  <View style={styles.branding}>
    <PoweredByKnockIcon />
  </View>
)}
```

`PoweredByKnockIcon` (packages/react-native/src/assets/PoweredByKnockIcon.tsx) is a 152×28 SVG **pill badge whose vector paths spell "Powered by Knock"** — the words are baked into the paths (plus a Knock "K" logomark). It is not a link and has no tap handler.

**How the flag is computed**: server-side and undocumented. The only first-party definition is the OpenAPI spec (https://docs.knock.app/openapi.json, fetched 2027-01-01), schema `UserInAppFeedSettingsResponse` → `features.branding_required`: *"Whether branding is required for the user's feed."* (boolean, required), served by `GET /v1/users/{user_id}/feeds/{id}/settings`. The client hook (`useFeedSettings.ts`, packages/react-core/src/modules/feed/hooks/useFeedSettings.ts) just fetches it per user+feed and coerces with `Boolean(...)`. Whether the flag is computed per plan is **Unverified** — but Knock's own source comment reveals the intent that branding be shown whenever the flag is true: the hook deliberately refuses to fabricate a default on flaky responses,

> "treat that as 'unknown' (leave settings null) rather than fabricating a default that would silently suppress branding when it is required."

That comment is the strongest first-party signal that Knock expects the footer rendered when the flag is true — but it governs Knock's own components, not yours.

## 3. Consequence of omitting it in a self-rendered UI

**No stated consequence anywhere.**

- ToS: the only Free-plan consequence is the Fees clause (pay for usage above the plan, §1). The generic residual clause ("Knock, in its sole discretion, may suspend or terminate your account […] for any reason") exists as it does for any conduct, but nothing ties it to branding.
- Pricing FAQ: "We don't hard cap your messages. Our priority is making sure the service continues to work as you'd expect. If you go over your limit, we'll get in touch with you about making sure you have a billing method in place next month." — overage handling is contact-and-bill, not enforcement.
- AUP: content and consent rules only.
- Docs: no page describes any enforcement, toggle, or consequence for feed branding.
- The flag is therefore, in practice, **informational input for UI libraries**: it is returned in the settings payload and consumed only by Knock's prebuilt components to decide their own footer rendering. No first-party source states what (if anything) happens when a custom UI ignores it. (That "informational" framing is this report's characterization; Knock has not stated it.)

## 4. What the Free plan page says verbatim about branding, and how branding is removed

- **Verbatim on Free: nothing.** The Free plan section of https://knock.app/pricing contains no branding sentence (§1). The expectation exists only as Starter's "Everything in Free, plus… Remove Knock branding" and the compare row "Remove Knock branding | No | Yes | Yes".
- **Removal path**: the pricing page implies upgrade (Starter or Enterprise). The docs describe **no** removal procedure — no page in the corpus mentions removing Knock branding, no contact path for it, and the docs plans page is silent. Whether the dashboard exposes any branding setting is **Unverified** (requires dashboard login).

## Domain note: knock.com is not Knock the notification service

`knock.com/pricing` is **Knockaway, Inc.** ("Knock"), a real-estate bridge-loan fintech ("Knock Bridge Loan Costs…", footer: "Copyright © 2027 Knockaway, Inc."), unrelated to Knock Labs, Inc., whose notification platform lives at **knock.app** (marketing) and **docs.knock.app** (docs). The ticket's fallback URL list included knock.com — it resolves to the wrong company; every first-party source for this question is on knock.app / docs.knock.app / github.com/knocklabs.

## What a self-rendered UI must show, at minimum

**Nothing is stated as mandatory.** No pricing sentence, ToS clause, AUP clause, or docs page obliges a hand-rolled feed to render Knock branding, and no consequence for omission is stated. If Cadence nonetheless wants to mirror Knock's prebuilt behavior (the only "reference implementation" that exists), it is exactly this, per surface that renders a feed:

- Gate on `features.branding_required` from `GET /v1/users/{id}/feeds/{channelId}/settings`.
- When true, render once at the bottom of each feed surface (popover **and** full page each get one), as the text "Powered by Knock" linking to `https://knock.app?utm_source=powered-by-knock&utm_medium=referral&utm_campaign=knock-branding-feed` in a new tab. Text only; no logo required on web.
- Toasts carry no branding in Knock's own UI and need none.

A middle path for the Free plan — render the footer only on one surface (e.g. the full `/notifications` page), or as unlinked text — matches nothing Knock states either way and is a product decision, not a documented obligation.

## Still unverified

- How the server computes `branding_required` (per plan, per environment, per feed?) — undocumented; observable only with accounts on multiple plans.
- Whether the flag actually flips to `false` on Starter/Enterprise — strongly implied by the pricing row ("Remove Knock branding: No → Yes") but never stated; would need a paid account to confirm.
- Any dashboard-side setting controlling feed branding — requires dashboard access; not documented in the corpus.
- Whether Knock would act on a Free account whose custom UI omits the footer — no statement either way; only the generic ToS discretion clause exists.
- Blog posts about the free plan/branding — none found via sitemap title search; a full read of every post was out of scope.

## Sources

All fetched 2027-01-01.

1. https://knock.app/pricing (and canonical https://knock.app/pricing.md, 14,313 bytes) — Free plan contents, Starter plus-list "Remove Knock branding", compare-plan row under "In-app feeds", over-limit FAQ
2. https://knock.app/legal/terms-of-service — full text read; Service Description, Fees, Trademarks, Termination; no branding clause
3. https://knock.app/legal/acceptable-use-policy — full text read; sections and "Sender identification" clause; no branding clause
4. https://docs.knock.app/llms-full.txt (3,355,783 bytes) — zero hits for `branding_required`, "Remove Knock branding", or feed branding; plans page (https://docs.knock.app/manage-your-account/knock-plans), email "Powered by Knock" FAQ, Branding page (https://docs.knock.app/template-editor/branding), `I18nContent` `poweredBy` key
5. https://docs.knock.app/openapi.json — `UserInAppFeedSettingsResponse.features.branding_required` ("Whether branding is required for the user's feed."), path `/v1/users/{user_id}/feeds/{id}/settings`
6. https://github.com/knocklabs/javascript (main tarball, 2027-01-01) — packages/react/src/modules/feed/components/NotificationFeed/NotificationFeed.tsx (footer link, UTM URL), packages/react/src/modules/feed/components/NotificationFeedPopover/NotificationFeedPopover.tsx (wraps NotificationFeed), packages/react-core/src/modules/feed/hooks/useFeedSettings.ts (fetch + "silently suppress branding when it is required" comment), packages/react-native/…/NotificationFeed.tsx and src/assets/PoweredByKnockIcon.tsx (SVG badge), repo-wide grep showing no branding in toast modules
7. https://knock.com/pricing — Knockaway, Inc. (real-estate fintech), unrelated company; establishes the domain distinction
8. https://knock.app/sitemap.xml → sitemap-0.xml — no blog posts about the free plan or branding
