import io, os, sys, tempfile, unittest
from datetime import date, timedelta
os.environ["MAKRON_DATA"] = tempfile.mkdtemp()
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from server import rules, seed, db, bot
seed.main(); from server.app import app
H = {"X-Makron": "1"}
def day(n): return (date.today() + timedelta(days=n)).isoformat()
class C:
    def __init__(s): s.k = app.test_client()
    def post(s, url, code=200, **b):
        r = s.k.post(url, json=b, headers=H); assert r.status_code == code, (url, b, r.status_code, r.json); return r.json
    def get(s, url, code=200):
        r = s.k.get(url); assert r.status_code == code, (url, r.status_code); return r.json if r.is_json else r.data
def login(e):
    c = C(); c.post("/api/login", email=e, password=seed.PASSWORD); return c
def company(email, **extra):
    return {"name": "Co " + email, "industry": "Plastics", "address": "Road 1", "district": "Dhaka", "contact": "T", "phone": "01700000000",
            "email": email, "reg_no": "REG-" + email, "caab_applicable": "no", **extra}
def register(role, email, **extra):
    c = C(); c.post("/api/register", role=role, email=email, password="Secret123!", name="Tester", company=company(email, **extra)); return c
def upload(c, doc_type="Company registration certificate"):
    r = c.k.post("/api/upload", data={"kind": "doc", "doc_type": doc_type, "file": (io.BytesIO(b"%PDF-1.4 test"), "doc.pdf")}, headers=H)
    assert r.status_code == 200, r.json; return r.json["id"]
def verify(c, admin):
    """Submit, review and approve the company through the real API."""
    st = c.get("/api/company/verification")
    for d in st["required"]: upload(c, d)
    c.post("/api/company/submit"); co = c.get("/api/me")["company"]
    admin.post("/api/admin", action="company", id=co["id"], status="Under Review")
    row = next(x for x in admin.get("/api/admin")["companies"] if x["id"] == co["id"])
    for d in row["documents"]: admin.post("/api/admin", action="document", id=d["id"], status="Accepted")
    admin.post("/api/admin", action="company", id=co["id"], status="Verified", checks=row["checklist"])
    return co["id"]
MACHINE = dict(name="Flow Test Molder", industry="Plastics", category="Injection Molding", brand="X", model="Y", year=2022, purchase_date=day(-800), price=100000000, salvage=10000000,
    life_years=10, description="d", capacity=100, capacity_unit="parts/hour", condition="Good", min_days=1, max_days=30, mode="both", rent_type="fixed", daily=1000000,
    agreement_duration="Per request", t_operator="a", t_transport="b", t_maintenance="c", t_damage="d", t_return="e")

class Rules(unittest.TestCase):
    def test_payment_split(s):
        s.assertEqual([x[1] for x in rules.schedule("fixed", "onsite", 5000000)], [2000000, 3000000])
        s.assertEqual([x[1] for x in rules.schedule("fixed", "offsite", 5000000)], [5000000])
        s.assertEqual(sum(x[1] for x in rules.schedule("fixed", "onsite", 100001)), 100001)
        s.assertEqual(rules.schedule("profit", "onsite", 0, 0), [])
    def test_depreciation_example(s):
        r = rules.depreciation(100000000, 10000000, 10, "2023-01-10", date(2026, 1, 10))
        s.assertEqual((r["annual"], r["monthly"], r["book_value"]), (9000000, 750000, 73000000))
        s.assertEqual(rules.depreciation(100000000, 10000000, 10, "1990-01-01")["book_value"], 10000000)
    def test_profit(s): s.assertEqual(rules.profit_due(10000000, 30, 1000000), (3000000, 2000000))

class Flow(unittest.TestCase):
    def run_rental(s, p, r, mid, mode, start):
        rid = r.post("/api/requests", machine_id=mid, start=day(start), end=day(start + 4), mode=mode, usage="u", location="l")["id"]
        a = f"/api/requests/{rid}/action"
        p.post(a, action="propose", total=5000000, note="n")
        p.post(a, 403, action="accept_proposal")
        r.post(a, action="accept_proposal")
        r.post(a, 400, action="accept_agreement", version=99)
        p.post(a, action="accept_agreement", version=1)
        s.assertEqual(r.get(f"/api/requests/{rid}")["payments"], [])          # nothing payable until both accept
        r.post(a, action="accept_agreement", version=1)
        return rid, a, r.get(f"/api/requests/{rid}")["payments"]
    def test_end_to_end(s):
        p, r, admin = register("provider", "p@t.co"), register("renter", "r@t.co"), login("admin@makron.demo")
        verify(p, admin); verify(r, admin)
        r.get(f"/files/{p.get('/api/documents')[0]['id']}", 403); r.get("/api/admin", 403)
        mid = p.post("/api/machines", **MACHINE)["id"]
        s.assertNotIn(mid, [m["id"] for m in r.get("/api/machines")])
        admin.post("/api/admin", action="machine", id=mid, status="approved")
        found = r.get("/api/machines?q=Flow+Test"); s.assertEqual(found[0]["id"], mid); s.assertNotIn("price", found[0])
        # on-site 40/60
        rid, a, pays = s.run_rental(p, r, mid, "onsite", 10)
        s.assertEqual([(x["amount"], x["status"]) for x in pays], [(2000000, "Due"), (3000000, "Scheduled")])
        p.post(a, 400, action="start"); r.post(f"/api/payments/{pays[1]['id']}/pay", 400)
        r.post(f"/api/payments/{pays[0]['id']}/pay"); r.post(f"/api/payments/{pays[0]['id']}/pay", 400)
        r.post("/api/requests", 400, machine_id=mid, start=day(12), end=day(13), mode="onsite", usage="u", location="l")  # no double booking
        s.assertEqual(r.get(f"/api/machines?q=Flow+Test&start={day(11)}&end={day(12)}"), [])
        p.post(a, action="start"); p.post(a, action="complete")
        r.post(f"/api/payments/{pays[1]['id']}/pay")
        r.post(a, action="rate", rating=5, quality=5, reliability=5, communication=5, timeliness=5, body="ok")
        s.assertIn(b"%PDF", r.get(f"/api/agreements/{rid}/pdf")[:8]); s.assertIn(b"%PDF", r.get(f"/api/receipts/{pays[0]['id']}/pdf")[:8])
        s.assertEqual(p.get("/api/analytics?from=%s&to=%s" % (day(0), day(30)))["booked_hours"], 40)
        s.assertEqual(p.get("/api/analytics")["earnings"], 5000000)
        # off-site 100%
        rid2, a2, pays2 = s.run_rental(p, r, mid, "offsite", 40)
        s.assertEqual([x["amount"] for x in pays2], [5000000]); p.post(a2, 400, action="start")
        r.post(f"/api/payments/{pays2[0]['id']}/pay"); p.post(a2, action="start")
        # profit share: no 40/100 rule
        mid2 = p.post("/api/machines", **{**MACHINE, "name": "Share", "rent_type": "profit", "share_pct": 25, "profit_method": "m", "payment_date": "d", "reporting": "r"})["id"]
        admin.post("/api/admin", action="machine", id=mid2, status="approved")
        rid3 = r.post("/api/requests", machine_id=mid2, start=day(5), end=day(6), mode="onsite", usage="u", location="l")["id"]; a3 = f"/api/requests/{rid3}/action"
        p.post(a3, action="accept"); p.post(a3, action="accept_agreement", version=1); r.post(a3, action="accept_agreement", version=1)
        d = r.get(f"/api/requests/{rid3}"); s.assertEqual((d["status"], d["payments"]), ("Confirmed", []))
        p.post(a3, action="start"); p.post(a3, action="complete"); r.post(a3, action="profit_report", profit=8000000); p.post(a3, action="profit_confirm")
        s.assertEqual(r.get(f"/api/requests/{rid3}")["payments"][0]["amount"], 2000000)
        # outsiders and CSRF
        login("renter@makron.demo").get(f"/api/requests/{rid}", 404)
        s.assertEqual(r.k.post(a, json={"action": "message", "body": "x"}).status_code, 403)

class Registration(unittest.TestCase):
    def test_mandatory_fields(s):
        def attempt(who, **change):
            return C().post("/api/register", 400, role="provider", email=who, password="Secret123!", name="T", company={**company(who), **change})["error"]
        for key in ("name", "reg_no", "address", "contact", "phone", "email", "caab_applicable"):
            attempt("m@t.co", **{key: ""})
        s.assertIn("CAAB Number", attempt("m@t.co", caab_applicable="yes"))
        attempt("m@t.co", email="nonsense"); attempt("m@t.co", phone="12")
        C().post("/api/login", 401, email="m@t.co", password="Secret123!")                      # nothing half-created
        register("provider", "one@t.co")
        s.assertIn("already used", attempt("two@t.co", reg_no="reg-ONE@T.CO"))
        c = register("provider", "caab@t.co", caab_applicable="yes", caab_no="CAAB-77")
        s.assertEqual(c.get("/api/me")["company"]["caab_no"], "CAAB-77")
        s.assertEqual(register("renter", "no@t.co", caab_no="ignored").get("/api/me")["company"]["caab_no"], "")

class Verification(unittest.TestCase):
    def test_states_documents_and_permissions(s):
        admin = login("admin@makron.demo"); p = register("provider", "vp@t.co", caab_applicable="yes", caab_no="CAAB-1"); other = register("renter", "vo@t.co")
        co = p.get("/api/me")["company"]; s.assertEqual(co["status"], "Unverified")
        p.post("/api/company/submit", 400)
        doc = upload(p); s.assertIn("CAAB certificate", p.post("/api/company/submit", 400)["error"])
        doc2 = upload(p, "CAAB certificate"); p.post("/api/company/submit"); p.post("/api/company/submit", 400)
        # only an administrator decides, and only an administrator or the owner reads documents
        for c, code in ((p, 403), (other, 403), (C(), 401)): c.post("/api/admin", code, action="company", id=co["id"], status="Verified")
        other.get(f"/files/{doc}", 403); C().get(f"/files/{doc}", 403); p.get(f"/files/{doc}"); admin.get(f"/files/{doc}")
        decide = lambda code=200, **k: admin.post("/api/admin", code, action="company", id=co["id"], **k)
        decide(400, status="Verified", checks=[]); decide(status="Under Review")
        all_checks = ["identity", "registration", "address", "contact", "caab"]
        decide(400, status="Verified", checks=all_checks[:-1])
        decide(400, status="Verified", checks=all_checks)                                          # documents not accepted yet
        admin.post("/api/admin", 400, action="document", id=doc2, status="Rejected")
        admin.post("/api/admin", action="document", id=doc2, status="Rejected", note="Unreadable")
        decide(400, status="Rejected"); decide(status="Rejected", note="Send a clear CAAB copy")
        v = p.get("/api/company/verification"); s.assertEqual((v["status"], v["note"], v["missing"]), ("Rejected", "Send a clear CAAB copy", ["CAAB certificate"]))
        p.post("/api/company/submit", 400)
        upload(p, "CAAB certificate"); p.post("/api/company/submit"); decide(status="Under Review")
        for d in p.get("/api/documents"):
            if d["review"] == "Pending": admin.post("/api/admin", action="document", id=d["id"], status="Accepted")
        decide(status="Verified", checks=all_checks)
        s.assertEqual([h["status"] for h in p.get("/api/company/verification")["history"]], ["Verified", "Under Review", "Pending", "Rejected", "Under Review", "Pending"])
        # changing identity details removes the badge
        p.k.put("/api/company", json={**p.get("/api/me")["company"], "address": "New address"}, headers=H)
        s.assertEqual(p.get("/api/me")["company"]["status"], "Unverified")

    def test_restrictions(s):
        admin = login("admin@makron.demo"); p = register("provider", "rp@t.co"); r = register("renter", "rr@t.co")
        made = p.post("/api/machines", **{**MACHINE, "name": "Draft Molder"}); s.assertTrue(made["draft"]); mid = made["id"]
        admin.post("/api/admin", action="machine", id=mid, status="approved")
        s.assertIn("verified", p.post(f"/api/machines/{mid}/toggle", 403)["error"])
        r.get(f"/api/machines/{mid}", 404); r.post("/api/requests", 404, machine_id=mid, start=day(3), end=day(4), mode="onsite", usage="u", location="l")
        pid = verify(p, admin); p.post(f"/api/machines/{mid}/toggle")
        s.assertEqual(r.get(f"/api/machines/{mid}")["verification"], "Verified")
        rid = r.post("/api/requests", machine_id=mid, start=day(3), end=day(4), mode="onsite", usage="u", location="l")["id"]; a = f"/api/requests/{rid}/action"
        p.post(a, action="accept")
        s.assertIn("must be verified", r.post(a, 403, action="accept_agreement", version=1)["error"])
        s.assertIn("other company", p.post(a, 403, action="accept_agreement", version=1)["error"])
        verify(r, admin); p.post(a, action="accept_agreement", version=1)
        admin.post("/api/admin", action="company", id=pid, status="Rejected", note="Licence expired")
        r.post(a, 403, action="accept_agreement", version=1)
        s.assertNotIn(mid, [m["id"] for m in C().get("/api/machines")])

class Reviews(unittest.TestCase):
    def test_machine_reviews(s):
        admin = login("admin@makron.demo"); renter = login("renter@makron.demo"); owner = login("provider@makron.demo")
        before = C().get("/api/machines/2/reviews"); s.assertEqual(before["count"], 0)
        rid = next(x["id"] for x in renter.get("/api/requests") if x["machine_id"] == 2 and x["status"] == "Active")
        a = f"/api/requests/{rid}/action"; scores = dict(rating=2, quality=2, reliability=3, communication=3, timeliness=2)
        renter.post(a, 400, action="rate", body="too early", **scores)
        owner.post(a, action="complete"); s.assertEqual(renter.get("/api/machines/2")["can_review"], rid)
        renter.post(a, action="rate", body="Blade needed service", **scores); renter.post(a, 400, action="rate", body="again", **scores)
        d = C().get("/api/machines/2/reviews"); s.assertEqual((d["count"], d["average"], d["items"][0]["body"]), (1, 2.0, "Blade needed service"))
        s.assertEqual(C().get("/api/machines/1/reviews")["count"], 1)                                # other machines unaffected
        vid = renter.get("/api/machines/2/reviews")["items"][0]["id"]
        s.assertTrue(renter.get("/api/machines/2/reviews")["items"][0]["mine"])
        s.assertEqual(owner.k.put(f"/api/reviews/{vid}", json={**scores, "body": "x"}, headers=H).status_code, 404)
        s.assertEqual(owner.k.delete(f"/api/reviews/{vid}", headers=H).status_code, 404)
        s.assertEqual(renter.k.put(f"/api/reviews/{vid}", json={**scores, "rating": 9}, headers=H).status_code, 400)
        s.assertEqual(renter.k.put(f"/api/reviews/{vid}", json={**scores, "rating": 4, "body": "Fixed quickly"}, headers=H).status_code, 200)
        s.assertEqual(C().get("/api/machines/2/reviews")["average"], 4.0)
        owner.post("/api/admin", 403, action="hide_review", id=vid, reason="r")
        admin.post("/api/admin", 400, action="hide_review", id=vid)
        admin.post("/api/admin", action="hide_review", id=vid, reason="Names a person")
        s.assertEqual(C().get("/api/machines/2/reviews")["count"], 0); s.assertIsNone(C().get("/api/machines/2")["rating"])
        s.assertEqual(renter.k.delete(f"/api/reviews/{vid}", headers=H).status_code, 403)            # cannot delete and repost
        admin.post("/api/admin", action="restore_review", id=vid)
        s.assertEqual(renter.k.delete(f"/api/reviews/{vid}", headers=H).status_code, 200)
        renter.post(a, action="rate", body="new", **scores)
    def test_sorting(s):
        admin = login("admin@makron.demo"); p = register("provider", "sp@t.co"); r = register("renter", "sr@t.co"); verify(p, admin); verify(r, admin)
        mid = p.post("/api/machines", **MACHINE)["id"]; admin.post("/api/admin", action="machine", id=mid, status="approved")
        for n, stars in enumerate((3, 5, 1)):
            rid = r.post("/api/requests", machine_id=mid, start=day(2 + n * 5), end=day(3 + n * 5), mode="offsite", usage="u", location="l")["id"]; a = f"/api/requests/{rid}/action"
            p.post(a, action="accept"); p.post(a, action="accept_agreement", version=1); r.post(a, action="accept_agreement", version=1)
            r.post(f"/api/payments/{r.get(f'/api/requests/{rid}')['payments'][0]['id']}/pay"); p.post(a, action="start"); p.post(a, action="complete")
            r.post(a, action="rate", rating=stars, quality=3, reliability=3, communication=3, timeliness=3, body=str(stars))
        get = lambda sort: [x["rating"] for x in C().get(f"/api/machines/{mid}/reviews?sort={sort}")["items"]]
        s.assertEqual((get("recent"), get("high"), get("low")), ([1, 5, 3], [5, 3, 1], [1, 3, 5]))

class Chat(unittest.TestCase):
    def ask(s, message, **k): return C().post("/api/chat", message=message, **k)
    def test_sectors(s):
        listed = {m["id"] for m in C().get("/api/machines")}
        for text, sector in (("I need machines for garment production.", "Garments & Textile"), ("I need equipment for food processing.", "Food & Agro-processing"),
                             ("I need machinery for construction work.", "Construction"), ("আমার পোশাক তৈরির মেশিন দরকার", "Garments & Textile")):
            out = s.ask(text); s.assertEqual((out["outcome"], out["context"]["industry"], out["engine"]), ("matched", sector, "rules"), text)
            s.assertTrue(out["machines"] and all(m["id"] in listed and m["industry"] == sector for m in out["machines"]))
            s.assertTrue(out["links"][0]["href"].startswith("/explore?industry="))
    def test_unclear_and_unavailable(s):
        for text in ("I need a machine", "packaging machine", "something nice"):
            out = s.ask(text); s.assertEqual((out["outcome"], out["machines"]), ("clarify", []), text); s.assertTrue(out["options"])
        s.assertEqual(s.ask("Pharmaceuticals", context=s.ask("packaging machine")["context"])["context"]["industry"], "Pharmaceuticals")
        out = s.ask("cement grinding"); s.assertEqual((out["outcome"], out["machines"]), ("none", []))
        out = s.ask("I need a crane"); s.assertEqual(out["outcome"], "none"); s.assertIn("No machine", out["reply"])
        out = s.ask("injection molding under 500 taka"); s.assertEqual(out["outcome"], "none"); s.assertIn("won't suggest", out["reply"])
    def test_new_sector_request_drops_old_category(s):
        first = s.ask("I need a crane"); out = s.ask("I need machinery for construction work", context=first["context"])
        s.assertEqual((out["outcome"], out["context"].get("category")), ("matched", None))
    def test_follow_up_keeps_context(s):
        first = s.ask("I need food processing equipment"); out = s.ask("only in Bogura", context=first["context"])
        s.assertEqual(out["context"]["location"], "Bogura"); s.assertTrue(all(m["district"] == "Bogura" for m in out["machines"]))
    def test_public_logged_and_redacted(s):
        s.ask("garment machine, call me 01712345678 or a@b.com")
        admin = login("admin@makron.demo"); row = admin.get("/api/admin")["chat"]["recent"][0]
        s.assertNotIn("01712345678", row["query"]); s.assertNotIn("a@b.com", row["query"])
        C().post("/api/chat", 400, message="  ")
    def test_optional_ai_only_classifies(s):
        old = bot.call_ai; os.environ["ANTHROPIC_API_KEY"] = "test-key-not-real"
        try:
            bot.call_ai = lambda system, message: '{"industry":"Plastics","category":"Extrusion","reply":"We have 50 extruders"}'
            out = s.ask("I make long hollow profiles"); s.assertEqual((out["engine"], out["outcome"], out["context"]["category"]), ("ai", "none", "Extrusion"))
            s.assertNotIn("50", out["reply"])
            def boom(system, message): raise OSError("offline")
            bot.call_ai = boom; s.assertEqual(s.ask("garment machine")["engine"], "rules")
        finally: bot.call_ai = old; del os.environ["ANTHROPIC_API_KEY"]

class Upgrade(unittest.TestCase):
    def test_old_database_gains_columns(s):
        import sqlite3
        old_dir, db.DATA, db.UPLOADS = (db.DATA, db.UPLOADS), tempfile.mkdtemp(), tempfile.mkdtemp()
        try:
            c = sqlite3.connect(os.path.join(db.DATA, "makron.db"))
            c.executescript("CREATE TABLE companies(id INTEGER PRIMARY KEY, user_id INTEGER, name TEXT, status TEXT); INSERT INTO companies VALUES(1,1,'Kept','Verified');"
                            "CREATE TABLE categories(id INTEGER PRIMARY KEY, industry TEXT, name TEXT); INSERT INTO categories VALUES(1,'Plastics','Extrusion');")
            c.commit(); c.close(); db.init(); db.init()
            c = db.connect(); s.assertEqual(tuple(c.execute("SELECT name,status,caab_no FROM companies").fetchone()), ("Kept", "Verified", ""))
            s.assertEqual(c.execute("SELECT COUNT(*) FROM categories WHERE industry='Construction'").fetchone()[0], 4); c.close()
        finally: db.DATA, db.UPLOADS = old_dir

if __name__ == "__main__": unittest.main()
