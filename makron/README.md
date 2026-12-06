# MAKRON — Shared Power. Greater Possibilities.

Industrial machine-sharing marketplace (hackathon demo). All companies, listings, reviews and payments are fictional sample data.

## Design
The home hero and navigation follow the owner's interface (video scrubbed by moving the pointer; it loops on touch screens), followed by scrolling sections using the owner's robot images.
`web/public/media/` holds the media. The video carries its generator's "AI / KlingAI" marks. The two Helvetica Now stylesheet links come from the owner's interface; check you are licensed to use that font. Without them (offline or the hosted link) a Helvetica/Arial fallback is used.

## Easiest: no installation
Double-click `MAKRON.html` to open it in Chrome, Edge or Firefox. Use the one-tap login buttons.
It is a browser-only copy of the demo: the server logic is ported to `web/src/demo/`, and data is saved only in that browser (no shared database).
Rebuild it with `python web/oneclick.py` (needs Node). Set HERO_LITE to a smaller encode of the video to keep the file light.

## Full version with server and database
Needs Python 3.10 or newer. The website is already built; Node is not needed to run it.

    pip install -r requirements.txt
    python run.py

Open http://127.0.0.1:5000. The first run creates and fills the database.
Reset the demo data: `python run.py --reset` (deletes all data and uploads).
Tests: `python tests/test_flow.py` (uses a temporary database).

## Company verification
- **Mandatory at registration:** registered company name, registration number, address, district, contact person, phone, company email, and an answer to whether a CAAB (Civil Aviation Authority of Bangladesh) number legally applies. The CAAB number is required only when the answer is yes. The site does not decide legal applicability; the company declares it and the administrator checks it.
- **States:** Not submitted → Pending → Under Review → Verified or Rejected (with a reason). Submission needs a registration certificate, plus a CAAB certificate when applicable.
- **Approval:** the administrator starts the review, accepts each required document, ticks every checklist item, then approves. Checks are manual; no government registry is connected.
- **Unverified companies** can browse, send requests and save listings as hidden drafts. They cannot publish a listing or accept a rental agreement. Listings of a company that loses verification leave the marketplace.
- Changing name, registration number, licence number, address, district or CAAB details removes the badge until reviewed again.
- Documents can be opened only by the owning company and administrators.

## Machine reviews
Only the renter of a completed rental can review that machine, once per rental. Authors can edit or delete their review. Administrators can hide (with a reason), restore or remove reviews; hidden reviews do not count and cannot be deleted and reposted. Machine pages sort by Most Recent, Highest Rated or Lowest Rated.

## Visitor assistant (chatbot)
No login needed; English and Bangla. **By default it is rule based, not AI** (keywords in `server/bot.json`). It recommends only machines that are currently listed, asks a follow-up when unclear, and says when nothing fits. Budgets are read as BDT per day. Administrators see usage under Chat Assistant; no account or network address is stored, and emails and long numbers are masked.

Optional AI reading of questions (server version only): set `ANTHROPIC_API_KEY` (and optionally `MAKRON_AI_MODEL`, default `claude-haiku-5-5`). The model only classifies the sentence into sector, category, location, budget and usage; replies and machines still come from the database, and any failure falls back to the rules. Visitors' messages are then sent to that service. This path is tested with a stand-in, **not against the real API**. Keep the key on the server only.

## Upgrading an existing database
Starting the new version adds the new columns, tables and the Construction categories without deleting data. Back up `data/` first. Existing companies that are not Verified will have their listings hidden until verified. To get the new sample data instead, run `python run.py --reset` (erases everything).

## Demo logins (password for all: Demo@1234)
| Role | Email |
|---|---|
| Admin | admin@makron.demo |
| Provider | provider@makron.demo (also steel@, pharma@, agro@, paper@, plastic@) |
| Renter | renter@makron.demo (also builder@, foods@) |
| Awaiting verification | newfactory@makron.demo (provider, Pending), newbuyer@makron.demo (renter, Under Review) |

## Five-minute demo script
0. Logged out, open the chat bubble: "I need machines for garment production." Then log in as admin and show Company Verification.
1. Log in as provider: Add New Machine, Preview, Publish.
2. Log in as admin (second browser or private window): Machine Listings, Approve.
3. Log in as renter: Explore Machines, open it, Request Rental (on-site).
4. Provider: Accept Request (or propose a new price), Accept final agreement.
5. Renter: Accept final agreement, pay the 40% advance (demo).
6. Provider: Start rental, Mark work completed. Renter: pay the 60%, review.
7. Show Analytics, Machine Depreciation, the SDG 9 page, Bangla and dark mode.

## Environment variables (all optional)
| Name | Default | Meaning |
|---|---|---|
| PORT | 5000 | Port |
| HOST | 127.0.0.1 | Use 0.0.0.0 to open from a phone on the same Wi-Fi |
| MAKRON_DEMO | 1 | 0 disables demo payments, on-screen codes/reset tokens and early rental start |
| MAKRON_SECRET | generated in data/secret.key | Session signing key |
| MAKRON_HTTPS | 0 | 1 marks cookies Secure |
| MAKRON_DATA | ./data | Database and uploads folder |
| ANTHROPIC_API_KEY | unset | Turns on AI reading of chat questions |
| MAKRON_AI_MODEL | claude-haiku-5-5 | Model used for that |

**Do not put this on the public internet as it is.** Demo mode shows password-reset tokens on screen and the seeded accounts (including admin) share a known password. A real deployment needs MAKRON_DEMO=0, new accounts, HTTPS and a production server.

## Architecture
- `web/src` React + TypeScript single-page app. `styles.css` holds the design system and both themes. `bn.txt` holds all Bangla interface text (English text is the key).
- `server/app.py` Flask JSON API: session login, role checks, workflow rules. Writes are serialised to prevent double booking and double payment.
- `server/rules.py` payments, depreciation, price suggestion and matching as pure functions.
- `server/db.py` SQLite schema. Money is stored as whole paisa.
- `server/pdf.py` agreement and receipt PDFs.
- Payment processing is isolated in the `pay` route; replace it to connect a real gateway.

Rebuild the front end after edits: `npm install` then `npm run build` (macOS/Linux, or Git Bash on Windows).

## Mobile
The site is mobile-first with a bottom tab bar, and has a web app manifest and service worker, sharing the same backend. It is **not** a native Android/iOS app. Installing it to a phone's home screen as an app generally requires serving it over HTTPS.

## Business rules and assumptions
- On-site fixed rent: 40% before start, 60% after completion. Off-site: 100% of the rental charge before collection.
- Profit share: no 40/100 rule. An agreed advance is credited against the provider's share (**assumption: confirm this**).
- Monthly rates count each started 30-day block. Analytics and SDG hours assume 8 hours per day.
- Depreciation: straight line, by completed months since purchase, never below salvage value. Not market value.
- Matching is rule-based, not AI.
- Refunds are never automatic; an administrator records the decision.

## Not done or demo only
- `MAKRON_Developer_Workflow.pdf` was not provided; rules follow the written brief. Check them against the PDF.
- Native mobile app. PostgreSQL (SQLite is used so it runs with no database setup).
- Real payment gateway, email/SMS and live map (all labelled demo).
- Real machine photos: illustrations appear until a provider uploads photos.
- Messaging refreshes every 8 seconds; it is not real-time push.
- PDFs are English only and may not render Bangla text typed by users. Seeded content, machine names, user-written text and a few messages containing numbers stay in English.
- Bangla wording should be reviewed by a native speaker.
- Theme and language are saved per browser, not synced to the account.
- Administrators manage subcategories; the nine main industries (including Construction) are fixed.
- Company details and documents are access-controlled but not encrypted at rest. Uploaded files are type-checked but not virus-scanned.
- The rule-based assistant understands listed keywords only; unusual wording gets a follow-up question.
- Contact page shows a demo address; there is no contact form.
