# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

80ml ("eightyml", a play on `.html`) generates interactive HTML wireframes/mockups for presenting ideas to clients — not production-ready code. It supports two template categories, both generated from a single free-text prompt with **no category selector in the UI** — the LLM auto-detects which category fits (see `category` in `GeneratedFields`, `lib/sumopod.ts`):
- **Chat app simulator** — WhatsApp-style (menu buttons, list bottom-sheets, multi-step flow overlays, product carousels).
- **Landing page** — browser-frame mockup (hero, feature grid, contact/signup form).

Full product context, design principles, and decision history live in `prd.md` — read it before making architectural changes.

## Commands

```bash
npm run dev     # start dev server (localhost:3000)
npm run build   # production build (also type-checks)
npm run start   # run a production build
npm run lint    # next lint
npm test        # run the Vitest suite (lib/*.test.ts)
```

Tests use [Vitest](https://vitest.dev) and live next to the code they cover (`lib/templateEngine.test.ts`, `lib/sumopod.test.ts`). Coverage is intentionally narrow: `templateEngine.ts`'s render functions are pure and deterministic (string in, string out), so they're tested directly with plain assertions — no DOM/browser needed. `sumopod.ts`'s `classifyAndExtract` is tested by stubbing `global.fetch` (`vi.stubGlobal("fetch", ...)`) with a fake Sumopod response, since it's the field-normalization logic (menu item type fallback, landing feature/form-field minimums, retry-on-empty-content) that has regression value — not the actual network call. `app/page.tsx`, the editor components, and `app/api/generate/route.ts` are not covered (thin glue code, exercised manually per the checklist below).

`.env` needs `SUMOPOD_API_KEY`, `SUMOPOD_BASE_URL`, and `SUMOPOD_MODEL` (Sumopod is an OpenAI-compatible proxy) — see `.env` (gitignored) and `prd.md` section 10.

## Architecture

**Two-stage generation pipeline — this is the core design constraint of the whole codebase:**

1. `lib/sumopod.ts` (`classifyAndExtract`) — calls the LLM (`claude-haiku-4-5` via Sumopod) with the user's free-text prompt and gets back **structured data only**: `GeneratedFields`, a discriminated union of `ChatAppFields` (`category: "chat_app"`) and `LandingPageFields` (`category: "landing_page"`), both carrying `in_scope`/`reason` for the scope guard. The LLM decides `category` itself as part of the same call — there's no separate classification step and no UI selector. The AI never writes HTML.
2. `lib/templateEngine.ts` — two **pure, deterministic functions**, one per category: `chatAppTemplate(ChatAppFields) -> HTML` and `landingPageTemplate(LandingPageFields) -> HTML`. All markup lives here as template strings (phone frame / browser frame, sheets, overlays, forms). This is what keeps output structurally consistent — see the "AI fills structure, never writes raw markup" principle in `prd.md` section 5, motivated by real structural bugs (mis-nested divs, invisible overlays) hit in the earlier manual `mockupwhatsapp` project. `renderWireframeTemplate(fields: GeneratedFields)` is the single dispatcher client code should call — it branches on `fields.category` and is the only export `app/page.tsx` imports for rendering.

Neither template function has server-only dependencies (their only import from `sumopod.ts` is `import type`, erased at compile time), so they're safe to import and call directly in client components — `app/page.tsx` does exactly this for live re-rendering during editing.

**Data flow:**
- `app/api/generate/route.ts` — POST endpoint. Runs the scope guard (`lib/rateLimit.ts`), calls `classifyAndExtract`, and returns `{ fields, usage }` (the raw `GeneratedFields` plus token usage, not rendered HTML — rendering happens client-side).
- `app/page.tsx` — single client component holding all UI state. Stores `fields` (`GeneratedFields | null`), debounces it (~300ms) into `debouncedFields`, and derives `html` via `useMemo(() => renderWireframeTemplate(debouncedFields))`. The debounce exists so the preview `<iframe srcDoc>` doesn't fully reload on every keystroke while editing. Preview `<iframe>` sizing branches on `debouncedFields.category` (phone-shaped for chat_app, browser-shaped for landing_page).
- `components/WireframeEditor.tsx` (chat_app) / `components/LandingPageEditor.tsx` (landing_page) — the editing UIs, chosen conditionally in `app/page.tsx` on `fields.category`. Each only ever mutates its own `GeneratedFields` variant via `onChange`, never touches rendered HTML/DOM directly — any new editing feature should follow this same pattern rather than editing the iframe. Shared styling primitives (`TERM` colors, `inputStyle`, `smallBtnStyle`, `Field`) live in `components/editorStyles.tsx` — both editors import from there rather than duplicating.
- `lib/rateLimit.ts` — F8 anti-abuse guard: 3 consecutive out-of-scope prompts (same browser, tracked via cookie, no auth in MVP) locks generation for 10 minutes. Category-agnostic — only cares about `in_scope`.

**Menu item types** (`MenuItem` in `lib/sumopod.ts`): `button` (single reply), `list` (opens a bottom-sheet of sub-options that are unrelated content the AI wrote, e.g. "Cek Saldo" → Tabungan/Giro/Deposito), `flow` (single-screen multi-field form overlay, see below), `carousel` (swipeable product cards). Up to **10** menu items total (`normalizeMenuItems` in `lib/sumopod.ts` and `MAX_MENU_ITEMS` in `WireframeEditor.tsx` — keep both in sync). Each type has its own required sub-fields with min/max counts enforced both in `normalizeMenuItems` (AI output) and in `WireframeEditor` (manual editing) — keep these in sync if the constraints ever change:
  - `list_options`: 2–5 strings (`LIST_OPTIONS_RANGE`)
  - `flow_fields`: 2–4 `{label, placeholder}` objects (`FLOW_FIELDS_RANGE`) — minimum is 2 so a flow always reads as a real multi-step form, not a single input pretending to be one
  - `carousel_items`: 2–4 `{title, subtitle, price}` objects (`CAROUSEL_ITEMS_RANGE`)

**Top-level menu overflow** (`chatAppTemplate` in `lib/templateEngine.ts`, constants `MAX_DIRECT_BUTTONS` / `OVERFLOW_VISIBLE_COUNT`): if a chat app has more than 3 menu items, only the first 2 **non-`list`** items render as direct buttons; everything else — including any AI-authored `list` item, wherever it sits in the array — is folded into a single synthetic "See All Options" bottom-sheet (`id="list-sheet-overflow"`, built by `renderOverflowSheet`). This is deliberate: there must never be two "See All Options"-styled buttons on screen at once. Tapping a row inside that overflow sheet calls `selectOverflowItem(idx)` → `openMenuItem(idx)`, i.e. it dispatches to the item's **real** type (opens its own flow/carousel/nested list), not a generic reply. At ≤3 items, all items render directly as before (a `list`-type item among them still sorts last, per the original product decision).

**Flow overlay design** (`renderFlowOverlay` + the `submitFlow`/`confirmFlow`/`reopenFlow` client-side JS in `templateEngine.ts`): a flow is a **single screen** showing all of its fields at once with one "Kirim" button — there is no more one-field-per-step pagination. Submitting closes the overlay and posts the result as a real chat bubble (bell icon + field-value rows + stacked "Konfirmasi"/"← Kembali" buttons), mirroring how WhatsApp Flows actually submit back into the conversation instead of showing a review/success screen inside the overlay itself. "Konfirmasi" swaps that bubble into the final success message; "← Kembali" removes the bubble and reopens the form (values are preserved since inputs are never cleared until final success) so the user can edit and resubmit. When wiring up dynamically-built onclick handlers like this from within the browser-side `<script>` block, prefer passing `this` (see `onclick="confirmFlow(idx, this)"`) over hand-escaping a quoted string argument — the whole `<script>` body is one big TS template literal, so a `\'` inside it gets consumed by *TypeScript's* string-escape parsing before the browser ever sees it, silently producing `''` instead of `\'` and breaking the generated JS. This bug already happened once during the flow redesign; verified via a headless-browser `console --errors` check.

**Landing page fields** (`LandingPageFields` in `lib/sumopod.ts`): `headline`/`subheadline`/`cta_label` for the hero, `features[]` (3–4 `{title, description}`, `normalizeLandingFeatures` + `FEATURES_RANGE` in `LandingPageEditor.tsx` — keep in sync), `form_title`/`form_fields[]` (2–4 `{label, placeholder}`, `normalizeLandingFormFields` + `FORM_FIELDS_RANGE`)/`form_submit_label` for the contact/signup section. `landingPageTemplate` renders these into a single-scroll browser-frame mockup (`.browser-frame` with a fake address bar) — no multi-screen navigation like chat_app, since a landing page is one page. The CTA button scrolls to the form section; submitting the form swaps `#lp-form-card`'s content for a static success message via inline `<script>` (`submitLandingForm`/`resetLandingForm`) — same "interactive demo, no real network call" philosophy as the chat app's flow confirmation.

**Sumopod quirk to know before touching `lib/sumopod.ts`:** instructions must go in the `user` role, not `system` — Sumopod injects its own ~1.5-2K token system context that pushes models into a "coding agent" tool-invocation mode if instructions are placed in `system`. Fix in place: instructions in `user` role + explicit "you have no tools" language + `tools: []` + `tool_choice: "none"`. See `prd.md` section 10 and section 12 for the full incident history.

## Deploy

Pushes to `main` deploy to Vercel (https://80ml.vercel.app/). Env vars are set manually in the Vercel dashboard since `.env` is gitignored.
