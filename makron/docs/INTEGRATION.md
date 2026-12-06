# Integration notes: provider, renter and admin workspaces

This records what was added to MAKRON from the integration brief, the decisions taken and how to check it. The README covers running and testing.

## Kept as it was
- Landing page, navigation, hero video, logos, the design system (cream / white / sand surfaces, MAKRON green #064E46, ink #15302A, muted #52645E, orange #F47735, line #E4DCCB, error #B3261E) and the dark theme.
- Login page and its one-tap buttons, now Provider Demo, Renter Demo and Admin Demo.
- The original MAKRON machines, companies, reviews, agreements, payments, analytics, depreciation, maintenance, matching, chatbot and Bangla support. Earlier dashboard tools sit under **More tools** in each workspace.

## Changed
- **Frontend only.** The Flask server, SQLite database and PDF generator were removed; the browser data layer in `web/src/demo/` (already used by the one-file build) is now the only backend. History: commit `2e02820`.
- **Build.** `build.mjs` (Node) replaces `build.sh` and `oneclick.py`. It writes `web/dist/` and `MAKRON.html`, and turns `bn.txt` into `i18n.ts`.
- **Routes.** Provider `#/owner/<section>`, renter `#/sme/<section>`, admin `#/admin/<section>`. Old `#/dash/...` and `#/profile` links redirect.
- **Status names.** Accepted rental requests are now "Approved". Company verification "Verified" is shown as "Approved", and "Unverified" as "Not submitted". A new status, "Additional Information Requested", lets the admin ask for more before deciding.
- **Verified badge** reads "✓ Verified (demo)", with a tooltip saying it is a simulated status.

## Added
| Area | Where |
|---|---|
| Reference catalogue, demo accounts, REQ-2026-101…103, PRP-2026-201…203, verification queue | `web/src/demo/extra.ts` |
| Proposals, overview figures, activity, utilization, terms, availability, settings, demo account switching, verification decisions | `web/src/demo/server.ts` |
| Provider workspace (8 sections) | `web/src/owner.tsx`, `settings.tsx` |
| Renter workspace (7 sections) | `web/src/sme.tsx`, marketplace in `market.tsx` |
| Admin overview and verification | `web/src/verify.tsx`, `admin.tsx` |
| Rental request and partnership proposal flows, proposal page | `web/src/partner.tsx`, `request.tsx` |
| Role switch, notices, dialogs, status tracker, thumbnails | `web/src/ui.tsx` |
| Charts (100% stacked utilization bars, grouped status columns) with legends, tooltips and table view | `web/src/charts.tsx` |
| Tests | `tests/run.mjs` (data layer), `tests/journeys.mjs` (journeys A–F in a browser) |

## Decisions and assumptions
- **One shared data set.** All three demo roles read and write the same browser data, so a change made in one role appears in the others at once.
- **Partnership maths.** Direct costs = raw materials + labour + electricity/operating + other agreed costs. Profit = revenue − direct costs. Owner share = revenue × % (revenue share) or max(profit, 0) × % (profit share), rounded to the nearest paisa. A proposal whose costs exceed its revenue cannot use profit share.
- **Proposal workflow.** Pending Review → Under Review → Negotiation → Approved, Rejected or Withdrawn. In Negotiation the renter can revise and resubmit. Accepting creates a linked demo agreement; it is not a contract.
- **Utilization.** Bengal Precision Works' four machines use the figures from the brief. Other machines use booked days over the last 90 days. The notice says no live monitoring is connected.
- **Demo sign-in from the admin details view.** Journey D and E end on the approved company's own profile. The details view offers "Open company profile (demo sign-in)". The role switch returns to the admin.
- **Machine photos.** Each machine type has a Commons photo of the same kind of machine; see `credits.csv` for each source and licence. A machine without a photo shows an illustration.
- **Bangla.** All new interface text has a Bangla line in `bn.txt`, written without a native-speaker review.

## How to check
1. `npm install`, then `npm run build`, then `npm test` and `npm run e2e`.
2. Open `MAKRON.html`, use **Reset demo**, then follow journeys A–F in the README.
