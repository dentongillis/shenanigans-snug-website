# Shenanigan's Snug website

The public website and staff area for Shenanigan's Snug Irish Pub & Grill in Cave Creek, Arizona.

- **Public site:** home, our story, our spaces, menu, live music calendar and flyers, make a booking (tables and private events), online ordering for pickup, contact with the newsletter, and jobs.
- **Staff area** at `/staff`:
  - **iPad view:** an always-on screen for the kitchen and bar, at `/staff?view=ipad`. Orders move from New to Being made to Ready with one tap, next to today's tables, events and sold out dishes. Set-up steps are in Settings.
  - **Today** and **Orders:** what needs doing now. Online ordering and table booking switch on and off here.
  - **Bookings, Days and rules:** the first day guests can book, days with no table bookings (or closed altogether), and weekdays that are walk-in only.
  - **Calendar:** bands, games, trivia and parties. Events can repeat daily, weekly, every two weeks or monthly, up to a last date or for the next 12 months. Tap a day to add an event or stop table bookings that day.
  - **Bookings:** table requests and private event inquiries.
  - **Contacts:** the newsletter list (copy, download, remove), messages and job applications.
  - **Calendar:** events, event types and flyers.
  - **Menu:** dishes, prices, photos and sold out.
  - **Website:** the pop-up, the "opening soon" switch, our spaces and the announcement bar.
  - **Settings:** hours, contact details, social links and who has access.

## Going live, in order

Do these before merging to `main`. Every push to `main` updates the live site.

1. **Connect a database.** In Vercel, open the project, choose Storage, then add Neon Postgres. This sets `DATABASE_URL`. The site creates its tables and loads the menu and calendar the first time it runs.
2. **Pick a setup code.** In Vercel, open Settings, then Environment Variables, and add `STAFF_SETUP_CODE` with a private phrase of at least 12 characters.
3. **Connect Airtable (optional).** Add `AIRTABLE_TOKEN` in the same place: a personal access token with `data.records:read` and `data.records:write` for the Shenanigans Snug base only. Everything guests send is then copied there. Settings in the staff area shows whether the copy is up to date.
4. **Merge to `main`.**
5. **Become the owner.** Open `/staff`, sign in, and enter the setup code. It works once.
6. **Close sign-ups.** In Clerk, open Access mode, choose Invite-only and save. From then on only people you create under Users in Clerk get a login, and that login opens the staff area. Settings shows who has access and warns you if sign-ups are open.
7. **Fill in the real details** in Settings: corner, street address, ZIP, phone, email and hours. Check the calendar too, since most months hold example events.
8. **On opening day**, open Website and switch off "Opening soon". Online ordering has its own switch in Orders. Then change or switch off the pop-up.

Without a database, the live site still shows every page, but orders, reservations and messages are refused with a clear message, so nothing is lost silently.

## Running it on a computer

`npm install`, then `npm run dev`, then open http://localhost:3000. It uses a temporary database that empties when it stops. `npm test` runs the checks for prices, hours and pickup times.

## Good to know

- Online ordering has one switch, in Orders and on Today. Pickup and table times never start before the opening day set in Bookings, under Days and rules.
- **Texts** go to staff who sign up in Settings, and to guests who tick the box on the booking form (confirmation, reminder, changes). They need `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_PHONE_NUMBER` in Vercel, Production only, and Twilio's approval of the toll-free number. Until then nothing is sent. Reminders and overnight texts go out on an hourly schedule (`vercel.json`). After connecting Twilio, an owner taps "Connect replies" in Settings so guests can answer C to cancel.
- **Job applications** need a mobile number and can carry a resume (PDF, Word or photo, under 4 MB). The file stays in the database and only signed-in staff can open it. Airtable gets its file name.
- "Where would you like to sit?" on table bookings comes from the spaces: each bookable space has a seating name (Inside or Outside; spaces that share a name show once), edited in Website. The choice shows in Bookings, Today, the iPad view, notifications and Airtable ("Seating").
- Guests pay at pickup. No card details are collected.
- Guests see confirmations on a private page that updates by itself. No emails or texts are sent automatically; staff can text a guest with one tap.
- Staff sign-in uses the pub's Clerk project in its development mode. Move Clerk to production mode and set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` to the `pk_live_` key when you are ready.
- The four space photos and the home page scenery were cut out of design mockups, so they are small. Upload full-size photos of the spaces in Website. The other photos are free stock photos from Unsplash, listed in `lib/photos.ts`.
- The newsletter list is only collected here. Send the emails from your own email account or a newsletter service.
