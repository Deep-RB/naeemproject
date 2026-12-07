// End-to-end demonstration journeys A–F from the integration brief, run in a real browser
// against the one-file build (MAKRON.html). Run with: npm run build && npm run e2e
// Test another copy with: node tests/journeys.mjs ../site/index.html
// Needs Playwright with Chromium (npm i -D playwright && npx playwright install chromium).
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let chromium;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); }
catch { console.error("Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium"); process.exit(1); }

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
const problems = [];
page.on("pageerror", e => problems.push("page error: " + e.message));
page.on("console", m => { if (m.type() === "error" && !/net::|fonts\.g/.test(m.text())) problems.push("console: " + m.text()); });

// Optional argument: another copy of the app to test, as a file path or an http(s) address (for example ../site/index.html).
const target = process.argv[2] || join(root, "MAKRON.html");
const url = /^https?:/.test(target) ? target : pathToFileURL(target.startsWith("/") ? target : join(process.cwd(), target)).href;
const open = async hash => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(400); };
const dialog = () => page.locator("[role=dialog]").last();
const row = text => page.locator("tbody tr", { hasText: text }).first();
const stat = async label => Number((await page.locator(".stat", { hasText: label }).first().locator("b").innerText()).replace(/[^\d]/g, ""));
const see = async (text, scope = page) => { await scope.getByText(text, { exact: false }).first().waitFor({ timeout: 5000 }); };
const switchTo = async role => { await page.locator(".role-switch").first().getByRole("button", { name: role, exact: true }).click(); await page.waitForTimeout(500); };
const day = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

const journeys = [];
const journey = (name, fn) => journeys.push([name, fn]);

journey("A — Provider lists equipment", async () => {
  await open("/login");
  await page.getByRole("button", { name: /Provider Demo/ }).click();
  await page.waitForURL(/#\/owner\/overview/);
  const listed = await stat("Total Listed Equipment");
  await page.locator(".side").getByRole("link", { name: "Add Equipment" }).click();
  await page.locator("#f-name").fill("E2E Gantry CNC Router");
  await page.locator("#f-group").selectOption("CNC Machines");
  await page.locator("#f-category").selectOption({ index: 1 });
  await page.locator("#f-brand").fill("Shenzhen Router Co.");
  await page.locator("#f-model").fill("GR-1325");
  await page.locator("#f-description").fill("Three-axis gantry router for wood, acrylic and aluminium sheets.");
  await page.locator("#f-capacity").fill("1");
  await page.locator("#f-capacity_unit").fill("sheet at a time");
  await page.getByLabel("Enable Production Partnership").check();
  await page.locator("#f-rate").fill("3200");
  await page.locator(".gallery input[type=radio]").first().check();
  await page.getByRole("button", { name: "Add Equipment", exact: true }).click();
  await see("The listing is in My Equipment and visible in the marketplace.");
  await page.getByRole("link", { name: "Go to My Equipment" }).click();
  await see("E2E Gantry CNC Router", page.locator("tbody"));
  await open("/explore");
  await page.locator("#f-q").fill("Gantry");
  await see("E2E Gantry CNC Router", page.locator("article.machine"));
  await open("/owner/overview");
  assert.equal(await stat("Total Listed Equipment"), listed + 1, "the listed-equipment statistic goes up by one");
});

let requestCode = "";
journey("B — Renter submits a fixed rental request; provider approves it", async () => {
  await switchTo("Renter");
  await page.waitForURL(/#\/sme\/overview/);
  await page.locator(".side").getByRole("link", { name: "Explore Equipment" }).click();
  await page.locator("#f-q").fill("CNC");
  await page.locator("#f-location").fill("Gazipur");
  const card = page.locator("article.machine", { hasText: "CNC Milling Machine (3-Axis VMC)" });
  await card.getByRole("link", { name: "View Details" }).click();
  await page.getByRole("link", { name: "Request Fixed Rental" }).click();
  await page.locator("#f-start").fill(day(150));
  await page.locator("#f-end").fill(day(154));
  await page.locator("#f-usage").fill("Milling aluminium housings for a switchgear order.");
  await see("৳22,500", page.locator(".estimate .total"));
  await page.getByRole("button", { name: "Submit rental request" }).click();
  await see("Rental request submitted");
  requestCode = await page.locator(".confirm-panel b").first().innerText();
  assert.match(requestCode, /^REQ-\d{4}-\d{3}$/);
  await page.getByRole("link", { name: "Go to My Requests" }).click();
  await see("Pending", row(requestCode));
  await switchTo("Provider");
  await open("/owner/requests");
  await row(requestCode).getByRole("button", { name: "Approve" }).click();
  await dialog().getByRole("button", { name: "Approve" }).click();
  await see("Approved", row(requestCode));
  await switchTo("Renter");
  await open("/sme/requests");
  await see("Approved", row(requestCode));
});

journey("C — Production partnership: renter proposes, provider accepts", async () => {
  await open("/machines/20");
  await page.getByRole("link", { name: "Submit Proposal" }).click();
  await see("Propose a Production Partnership");
  await page.locator("#f-location").fill("Tejgaon, Dhaka");
  await page.locator("#f-project").fill("Shaft batch for pumps");
  await page.locator("#f-product").fill("Stainless pump shafts");
  await page.locator("#f-description").fill("Turning and facing 800 stainless shafts for a local pump maker.");
  await page.locator("#f-quantity").fill("800");
  await page.locator("#f-duration").fill("3 weeks");
  await page.locator("#f-start").fill(day(160));
  await page.locator("#f-end").fill(day(181));
  await page.locator("label.choice", { hasText: "Revenue Share" }).click();
  await page.locator("#f-pct").fill("20");
  await page.locator("#f-revenue").fill("500000");
  await page.locator("#f-raw").fill("150000");
  await see("৳1,00,000", page.locator(".estimate .total"));
  await page.getByRole("button", { name: "Submit proposal" }).click();
  await see("Partnership proposal submitted");
  const code = await page.locator(".confirm-panel b").first().innerText();
  assert.match(code, /^PRP-\d{4}-\d{3}$/);
  await page.getByRole("link", { name: "Go to Partnership Proposals" }).click();
  await see("Pending Review", row(code));
  await switchTo("Provider");
  await open("/owner/proposals");
  await row(code).getByRole("link", { name: "View Full Proposal" }).click();
  await page.waitForURL(/#\/proposals\/\d+$/);
  await page.locator("h1", { hasText: "Shaft batch for pumps" }).waitFor();
  await see("Stainless pump shafts");
  await page.getByRole("button", { name: "Accept Proposal" }).click();
  await dialog().getByRole("button", { name: "Accept Proposal" }).click();
  await see("Demo agreement");
  await switchTo("Renter");
  await open("/sme/proposals");
  await see("Approved", row(code));
});

const verify = async (role, company) => {
  const tab = role === "provider" ? "providers" : "renters", Who = role === "provider" ? "Provider" : "Renter";
  await switchTo("Admin");
  await open("/admin/overview");
  const approved = await stat(`Approved ${Who}s`), pending = await stat(`Pending ${Who} Applications`);
  await page.getByRole("link", { name: `${Who} Verification` }).first().click();
  await page.waitForURL(new RegExp(`#/admin/${tab}`));
  await page.getByRole("tab", { name: new RegExp(`Pending ${Who}s`) }).click();
  await row(company).getByRole("button", { name: "View Details" }).click();
  await see("Business information", dialog());
  await see("Illustrative Information", dialog());
  await dialog().getByRole("button", { name: "Approve" }).click();
  for (const box of await dialog().locator(".checks-box input[type=checkbox]").all()) await box.check();
  await dialog().getByRole("button", { name: "Approve" }).click();
  await page.getByRole("tab", { name: new RegExp(`Approved ${Who}s`) }).click();
  await see("Approved", row(company));
  await open("/admin/overview");
  assert.equal(await stat(`Approved ${Who}s`), approved + 1, "approved count goes up");
  assert.equal(await stat(`Pending ${Who} Applications`), pending - 1, "pending count goes down");
  await open(`/admin/${tab}`);
  await page.getByRole("tab", { name: new RegExp(`Approved ${Who}s`) }).click();
  await row(company).getByRole("button", { name: "View Details" }).click();
  await dialog().getByRole("button", { name: "Open company profile (demo sign-in)" }).click();
  await page.waitForURL(role === "provider" ? /#\/owner\/company-profile/ : /#\/sme\/profile/);
  const card = page.locator(".company-card");
  await see(company, card);
  await see("Approved", card);
};
journey("D — Admin verifies a provider", () => verify("provider", "Barind Food Equipment Works"));
journey("E — Admin verifies a renter", () => verify("renter", "Sylhet Tea Packers"));

journey("F — Asset utilization and Adjust Terms", async () => {
  await switchTo("Provider");
  await open("/owner/utilization");
  await see("Illustrative utilization data — no live machine monitoring is connected.");
  for (const [name, util, idle] of [["CNC Milling", 80, 20], ["CNC Turning Lathe", 45, 55], ["Hydraulic CNC Press Brake", 30, 70], ["Precision Surface Grinding", 65, 35]]) {
    const bar = page.locator(".hbar", { hasText: name });
    await see(`${util}%`, bar); await see(`${idle}%`, bar);
  }
  const line = () => row("Precision Surface Grinding Machine");
  await line().getByRole("button", { name: "Adjust Terms" }).click();
  await dialog().locator("#f-availability").selectOption("Limited Availability");
  await dialog().locator("#f-daily").fill("3000");
  await dialog().getByRole("button", { name: "Save terms" }).click();
  await see("Limited Availability", line());
  await see("৳3,000", line());
});

await page.goto(url + "#/");
let failed = 0;
for (const [name, fn] of journeys) {
  try { await fn(); console.log("ok   " + name); }
  catch (e) { failed++; console.log("FAIL " + name + "\n     " + String(e.message).split("\n").slice(0, 6).join("\n     ")); await page.screenshot({ path: join(root, "e2e-failure.png"), fullPage: true }).catch(() => { }); break; }
}
if (problems.length) { failed++; console.log("Browser errors:\n  " + problems.join("\n  ")); }
await browser.close();
console.log(failed ? "\nJourneys failed" : `\n${journeys.length} journeys passed`);
process.exit(failed ? 1 : 0);
