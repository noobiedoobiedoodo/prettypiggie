# Pretty Piggie Makeover Studio — Runbook, Privacy & Retention Policy

Routes: `/` (`#makeover-studio` unified dual-engine hub) & `/makeover-studio` (standalone studio) · APIs: `POST /api/makeover/transform`, `GET /api/makeover/health`

## Status
- Code complete & unified directly onto the `/` Preorder Landing Page alongside the zero-cost on-device MediaPipe algorithm (`Instant Free Avatar`), with zero `/boutique` links on `/` or `/makeover-studio`.
- **Live AI quality validation**: ready to execute immediately once `GEMINI_API_KEY` (or `OPENAI_API_KEY`) is placed in `.env.local` (gitignored) or Vercel environment variables.
- Without `GEMINI_API_KEY` or `OPENAI_API_KEY`, `POST /api/makeover/transform` fails closed (HTTP 503 `AI_PROVIDER_NOT_CONFIGURED`). It never fakes a sticker/mask fallback; visitors can preview the branded frame or switch to the 100% on-device Instant Free Avatar tab.
- Release gates: `npm run audit:release` checks `MAKEOVER_STUDIO_PRIVACY_GATES_VALIDATION_AND_FAIL_CLOSED`, `PREORDER_LANDING_AND_BOUTIQUE_ROUTE_SPLIT`, and `VIRAL_MAKEOVER_CHALLENGE_AND_SHARE_ROOT_ROUTING`.

## Architecture
1. Browser decodes the photo via EXIF-orientation-safe `createImageBitmap`, downsizes to ≤1280px JPEG (strips EXIF), and POSTs multipart to `POST /api/makeover/transform`.
2. Server validates: same-origin CSRF, multipart/form-data, ≤6 MB, magic-byte JPEG/PNG/WebP, valid personality (`glam-piggie` | `sweet-piggie` | `glitter-piggie` | `royal-piggie` | `fashion-piggie`), `consentAccepted=true`, `ageConfirmed=true`.
3. Server rate limits (5/min, 15/hour per IP) and reserves estimated cost against `MAKEOVER_DAILY_BUDGET_USD` (default `$25`) before calling the provider; reservation is automatically released on failure.
4. Server sends explicitly labeled **IMAGE 1 (Customer Portrait)** + **IMAGE 2 (`master-pretty-piggie-reference.png`)** + `MASTER_PRETTY_PIGGIE_STYLE_BIBLE` + per-personality directive to Gemini (`gemini-2.5-flash-image` with `responseModalities: ['TEXT', 'IMAGE']`, `imageConfig: { aspectRatio: '1:1' }`) or OpenAI (`gpt-image-1`).
5. Output is magic-byte validated (≥8 KB) before returning as a data URL. Branded `9:16` (`1080×1920`), `1:1` (`1080×1080`), and `4:5` (`1200×1500`) `PrettyPiggie.com` posters—plus optional local-only Display Name and Before & After split—are composed 100% client-side.

## Master Character
`public/brand/makeover-studio/master-pretty-piggie-reference.png` — all five personalities share `MASTER_PRETTY_PIGGIE_STYLE_BIBLE` (`src/lib/makeoverStyles.ts`); only makeup, accessories, and styling differ.

## Retention Policy (As Implemented)
- Pretty Piggie writes **no** original photo or generated image to disk, database, or logs. Request buffers are zero-filled (`portraitBuffer.fill(0)`) in `finally` immediately after processing.
- Nothing is posted publicly; there is no gallery. Sharing is always a voluntary customer action.
- Any optional Display Name / `@handle` printed on the poster stays strictly client-side inside the local canvas PNG and is never sent to any server or encoded in challenge URLs.
- The photo IS transmitted to the configured third-party AI provider; that provider's API data-retention terms apply. **Review/confirm those terms and update the on-page consent text before launch.**
- The optional "featuring" checkbox is separate and records nothing server-side today (no storage exists).
- Minors: customers must confirm 18+ or parent/guardian permission.

## Open Items Before Launch
- Add `GEMINI_API_KEY` (or `OPENAI_API_KEY`) + `MAKEOVER_DAILY_BUDGET_USD` in `.env.local` / Vercel env vars, then run real portraits through all 5 personalities to judge likeness, snout/ear integration, and consistency.
- Privacy/legal counsel review (face-image processing, biometric-privacy statutes, COPPA/minors, provider terms, CCPA).
- Configure Upstash Redis / Vercel KV env vars (`KV_REST_API_URL` + `KV_REST_API_TOKEN`) for global cross-instance rate limiting and budget enforcement in multi-instance production.
