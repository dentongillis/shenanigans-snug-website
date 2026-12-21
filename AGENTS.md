# AGENTS.md: Shenanigan's Snug website

Next.js (App Router), React, plain CSS, Postgres. The owners are not developers, so copy and staff tools must stay plain and simple. Next's own docs ship in `node_modules/next/dist/docs/`.

## Layout

| Path | What it is |
| --- | --- |
| `app/(site)/` | Public pages. `layout.tsx` holds the header, footer and Restaurant structured data |
| `app/staff/` | Staff page and its stylesheet. The app itself is in `components/staff/` |
| `app/api/orders`, `reservations`, `inquiries` | What guests can send. Every one validates on the server, is rate limited, and creates a notification |
| `app/api/track/[token]` | Status for a guest's private confirmation page. Never return phone numbers here |
| `app/api/staff/[...path]` | Every staff action, in two tables: `H` (all staff) and `OWNER` (owners only) |
| `lib/db.ts` | Connection, schema and first-run seed |
| `lib/staff-auth.ts` | Clerk token check, invite codes, roles |
| `lib/time.ts` | Arizona time, opening hours, pickup and table times |
| `lib/order.ts` | Prices and paid extras |
| `data/` | Seed menu and confirmed past events. Used only on first run and as a fallback |
| `public/vendor/` | jsPDF (calendar download) and pdf.js (PDF flyers), loaded on demand |

## Rules to keep

- **Being signed in is not being staff.** Clerk sign-up is open to the public, so every staff route goes through `requireStaff`, which checks the `staff` table.
- **Prices come from the database**, never from the browser. See `priceOrder`.
- **Never accept a request that can't be stored.** With no `DATABASE_URL`, production refuses requests (503). Previews and local runs use a throwaway in-memory database (`TEMP_DB`), where any signed-in user is an owner because there is nothing private in it.
- **Schema changes:** `lib/db.ts` only creates tables on a fresh database. Changing a table that already exists needs a migration.
- **Don't invent** hours, prices, reviews or contact details. Missing contact details show as "coming soon".
- Times are Arizona time, all year. Use `azNow()`, not `new Date()`.
- No `alert`, `confirm` or `prompt`. Destructive staff buttons ask for a second tap.
- Pages must not scroll sideways from 320px up. Use `minmax(0,1fr)` for grid columns that hold scrolling rows.

## Look

A steakhouse take on an Irish pub: near-black green, ivory pages, brass accents, large food photos beside large Libre Caslon Display headings, square buttons. Body text is Figtree. Tokens are at the top of `app/globals.css`. Copy is short, friendly and in sentence case. The staff area is deliberately plainer and denser.

The photos are about 700px wide, so they are shown at half the screen or less on desktop. Replace them with larger originals before showing any of them full width.

## Checks

`npm run typecheck`, `npm test`, `npm run build`.
