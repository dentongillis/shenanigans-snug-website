# Shenanigan's Snug website

The public website and staff area for Shenanigan's Snug Irish Pub & Grill in Cave Creek, Arizona.

- **Public site:** home, menu, online ordering for pickup, live music calendar, reservations, private parties, our story, gallery and visit.
- **Staff area** at `/staff`: live orders, reservations, party requests and messages, notifications with sound, the events calendar and flyers, the menu, opening hours, contact details and who has access.

## Going live, in order

Do these before merging to `main`. Every push to `main` updates the live site.

1. **Connect a database.** In Vercel, open the project, choose Storage, then add Neon Postgres. This sets `DATABASE_URL`. The site creates its tables and loads the menu and calendar the first time it runs.
2. **Pick a setup code.** In Vercel, open Settings, then Environment Variables, and add `STAFF_SETUP_CODE` with a private phrase of at least 12 characters.
3. **Merge to `main`.**
4. **Become the owner.** Open `/staff`, sign in, and enter the setup code. It works once. Everyone else joins with an invite code you create in Settings.
5. **Fill in the real details** in Settings: street address, phone, email and hours. Check the calendar too, since most months hold example events.

Without a database, the live site still shows every page, but orders, reservations and messages are refused with a clear message, so nothing is lost silently.

## Running it on a computer

`npm install`, then `npm run dev`, then open http://localhost:3000. It uses a temporary database that empties when it stops. `npm test` runs the checks for prices, hours and pickup times.

## Good to know

- Guests pay at pickup. No card details are collected.
- Guests see confirmations on a private page that updates by itself. No emails or texts are sent automatically; staff can text a guest with one tap.
- Staff sign-in uses the pub's Clerk project in its development mode. Move Clerk to production mode and set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` to the `pk_live_` key when you are ready.
- The photos are from Mountain View Pub.
