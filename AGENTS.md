# AGENTS.md: Shenanigan's Snug website

Next.js (App Router), React, plain CSS, Postgres. The owners are not developers, so copy and staff tools must stay plain and simple. Next's own docs ship in `node_modules/next/dist/docs/`.

## Layout

| Path | What it is |
| --- | --- |
| `app/(site)/` | Public pages. `layout.tsx` holds the header, footer and Restaurant structured data |
| `app/staff/` | Staff page and its stylesheet. The app itself is in `components/staff/` |
| `app/api/orders`, `reservations`, `inquiries`, `newsletter` | What guests can send. Every one validates on the server and is rate limited. All but `newsletter` create a notification |
| `app/api/track/[token]` | Status for a guest's private confirmation page. Never return phone numbers here |
| `app/api/staff/[...path]` | Every staff action, in two tables: `H` (all staff) and `OWNER` (owners only) |
| `lib/db.ts` | Connection, schema and first-run seed. `ADDED` holds everything newer than the first version and is applied to existing databases |
| `lib/photos.ts` | Stock photos used on the public pages |
| `components/logo.tsx` | The text logo as a vector, and the shamrock |
| `components/popup.tsx` | The home page pop-up. The staff preview uses the same card |
| `lib/staff-auth.ts` | Clerk token check, roles, who gets in |
| `lib/time.ts` | Arizona time, opening hours, pickup and table times |
| `lib/order.ts` | Prices and paid extras |
| `data/` | Seed menu and confirmed past events. Used only on first run and as a fallback |
| `public/vendor/` | jsPDF (calendar download) and pdf.js (PDF flyers), loaded on demand |

## Rules to keep

- **Being signed in is not being staff.** Every staff route goes through `requireStaff`, which checks the `staff` table. A new login is only added there by `join`, and only while Clerk itself says sign-ups are closed (`lib/clerk-signups.ts`). Never let it pass when that answer is open or unknown.
- **Prices come from the database**, never from the browser. See `priceOrder`.
- **Never accept a request that can't be stored.** With no `DATABASE_URL`, production refuses requests (503). Previews and local runs use a throwaway in-memory database (`TEMP_DB`), where any signed-in user is an owner because there is nothing private in it.
- **Schema changes:** add them to `ADDED` in `lib/db.ts`, written so they can run twice, and widen the check in `prepare` that decides whether an existing database needs them (today it looks for `airtable_queue`).
- **Settings** are one JSON row merged over `SEED_SETTINGS`, so a new setting needs a default there and a line in `PATCH settings`.
- **`openingSoon`** changes the wording on the booking, order, contact and story pages and leaves opening hours out of the search-engine data.
- **Taking orders** depends only on `settings.ordering`. **When** guests can book or pick up comes from `Rules` in `lib/types.ts` (hours, `opensOn`/`opensAt`, `daysOff`, `noTables`), read by `dayBlocked`, `tableTimes` and `pickupSlots` in `lib/time.ts`. The API routes check the same functions, so never test hours on their own.
- **Repeating events** are stored as one row per date with a shared `series`. `repeatDates` in `lib/time.ts` works out the dates for both the form and the API.
- **Text alerts** (`lib/texts.ts`, wording in `lib/text-format.ts`) go to staff who agreed and confirmed their number with a code, and to guests who ticked the box for that one booking (`planGuest`). Never text a guest about anything else. `notify` queues them and `flush` sends them after the response. Put guest text through `plain`, never include a message's content, and keep one alert within 160 characters. `/terms` and `/privacy` describe this and Twilio's approval of the number relies on them, so change all of them together.
- **Airtable** (`lib/airtable.ts`) gets a one-way copy. Database triggers queue every change to orders, reservations, inquiries and subscribers, and `sync` sends them after the response. Never make a guest wait for Airtable, and never read from it. A new column to copy needs a field in the base and its field id here.
- **The iPad view** (`components/staff/pad.tsx`) must fit 1024 by 768 and 768 by 1024 without scrolling the page. Buttons are at least 44px, and every status change offers Undo.
- **Don't invent** hours, prices, reviews or contact details. Missing contact details show as "coming soon".
- Times are Arizona time, all year. Use `azNow()`, not `new Date()`.
- No `alert`, `confirm` or `prompt`. Destructive staff buttons ask for a second tap.
- Pages must not scroll sideways from 320px up. Use `minmax(0,1fr)` for grid columns that hold scrolling rows.

## Look

The layout follows murraysbar.ie, at the owners' request, with the Snug's own colors, words, logos and photos. Never copy that site's photos, text or code.

- Near-black rooms (`.dark`) lit green from the left and amber from the right, with cream rooms (`.cream`, `.paper`) in between. Tokens are at the top of `app/globals.css`.
- Forum capitals for headings, Poppins for reading (both self-hosted in `app/fonts`). Pill buttons: `.btn.main` (green) and `.btn.line`.
- One thin line with dots threads the pages together: `Node`, `Rule`, `Kicker`. Shamrock rules (`LeafRule`) belong to the spaces and the pop-up.
- Motion: the hero loads in, `[data-rise]` sections rise as they arrive (`Motion`), and `Reveal` opens the bar photo out of a circle as you scroll. All of it is off for reduced motion, and pages are complete without JavaScript.
- Copy is short, friendly, in sentence case, American spelling. The staff area is deliberately plainer and denser.
- Logos: the text logo (`<Logo>`) in the header, the round badge (`/img/badge.webp`) in the footer, pop-up and sign-in, and the original (`/img/logo.png`) on the printed calendar and in the staff menu.

## Checks

`npm run typecheck`, `npm test`, `npm run build`.
