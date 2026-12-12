# Bridget & Chuck wedding website

Next.js App Router website for 17 and 20 December 2026.

## Run locally

```sh
npm install
npm run dev
```

## Build

```sh
npm run build
```

The static export is written to `out/`.

## Included

- Bouquet artwork and the couple's four original photos
- Design references inspected from five supplied screen recordings (not included as gallery content)
- Live countdown to 20 December 2026, noon WAT
- Schedule, colour tabs, photo lightbox, FAQ accordions
- Five placeholder portraits for bridesmaids and five for groomsmen
- RSVP draft form with attendance, up to four guests including the invitee, event selection and notes
- Six gift ideas and a cash-gift demo

## Before inviting guests

Static-only previews save RSVP drafts on each visitor’s device. Use the included Node server described below to collect real RSVPs. Gift interest remains device-local. Gift payment is intentionally mocked; no money is collected. Confirm exact venues, invitation allocations, programme, bridal-party names/photos and bank/delivery details.

Edit shared page content in `app/Wedding.js` and styling in `app/style.css`. Replace bridal-party SVG placeholders with real portraits when supplied. Bouquet art is AI generated; couple photos and video memories are supplied by the user.

## Collect real RSVPs with the included server

Run `npm run build`, then `npm start`. The included Node server serves the Next.js export and accepts validated RSVPs at `/api/rsvp`. Responses are saved in `data/rsvps.jsonl`, outside the public assets; set `WEDDING_DATA_DIR` to persistent storage for deployment. The form detects this server and changes to “Send RSVP”. On static-only hosting it transparently remains a clearly labelled device-local draft. The server binds to localhost; put it behind an HTTPS reverse proxy for guests, retain a persistent data volume and back up the RSVP file. There is no public guest-list endpoint. Gift payments remain a demo.

## Pages and gallery

- `/` — invitation and countdown
- `/celebration/` — wedding programme
- `/gallery/` — automatic horizontal photo slider (1 → 2 → 3 → 4 → 1), touch scrolling, arrows, dots, pause control and lightbox
- `/wedding-party/` — bridesmaids and groomsmen
- `/dress-code/` — celebration palettes
- `/gifts/` — photographic gift list and payment demo
- `/rsvp/` — guest response form
- `/faq/` — practical questions

Gifts and RSVP are prominent CTAs in the desktop menu and remain visible in the mobile header. Other mobile links open from the menu. Legacy section hash URLs redirect to the corresponding page.

The homepage’s “Bless our beginning” button opens Gifts beside “Celebrate with us”. The gallery advances every 4.5 seconds, pauses during hover/focus and lightbox use, and respects reduced-motion preferences.
