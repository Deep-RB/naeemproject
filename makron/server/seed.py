"""Fictional demo data. Rentals are created through the real API so records follow the business rules."""
import json, os, shutil
from datetime import date, timedelta
from werkzeug.security import generate_password_hash
from . import db, pdf, photos

PASSWORD = "Demo@1234"
def day(n): return (date.today() + timedelta(days=n)).isoformat()
CATS = {"Garments & Textile": ["Industrial Sewing", "Knitting", "Fabric Cutting", "Embroidery", "Dyeing", "Printing"],
 "Steel & Re-rolling (Rod)": ["Rolling Machines", "Metal Cutting", "Metal Processing"], "Cement": ["Grinding", "Mixing", "Packaging"],
 "Pharmaceuticals": ["Tablet Processing", "Capsule Processing", "Liquid Processing", "Packaging"],
 "Food & Agro-processing": ["Food Processing", "Sorting", "Drying", "Packaging"], "Pulp & Paper": ["Paper Production", "Paper Cutting", "Paper Rolling"],
 "Plastics": ["Injection Molding", "Extrusion", "Blow Molding"], "Construction": db.CONSTRUCTION, "Other": ["General Machinery"]}
# email, company, industry, district, division, verification
PROVIDERS = [("provider@makron.demo", "Padma Knit Industries (Sample)", 0, "Gazipur", "Dhaka", "Verified"),
 ("steel@makron.demo", "Meghna Re-Rolling Works (Sample)", 1, "Narayanganj", "Dhaka", "Verified"),
 ("pharma@makron.demo", "Surma Pharma Labs (Sample)", 3, "Dhaka", "Dhaka", "Verified"),
 ("agro@makron.demo", "Karatoa Agro Processing (Sample)", 4, "Bogura", "Rajshahi", "Verified"),
 ("paper@makron.demo", "Karnaphuli Paper Converters (Sample)", 5, "Chattogram", "Chattogram", "Verified"),
 ("plastic@makron.demo", "Rupsha Polymer Ltd (Sample)", 6, "Khulna", "Khulna", "Verified")]
RENTERS = [("renter@makron.demo", "Jamuna Apparel Studio (Sample)", 0, "Dhaka", "Dhaka", "Verified"),
 ("builder@makron.demo", "Gomti Fabrication House (Sample)", 1, "Cumilla", "Chattogram", "Verified"),
 ("foods@makron.demo", "Teesta Foods (Sample)", 4, "Rangpur", "Rangpur", "Verified")]
# provider, name, category, brand, model, capacity, unit, condition, daily BDT, mode, price BDT
M = [(0, "Computerized Circular Knitting Machine", "Knitting", "Fukuhara", "V-LEC4", 320, "kg/day", "Excellent", 8500, "onsite", 3200000),
 (0, "Automatic Fabric Cutting Table", "Fabric Cutting", "Gerber", "Z1", 1500, "pieces/day", "Good", 12000, "onsite", 4500000),
 (0, "12-Head Embroidery Machine", "Embroidery", "Tajima", "TMBR-SC", 900, "pieces/day", "Excellent", 6500, "both", 2100000),
 (0, "Single Needle Lockstitch Set (10 units)", "Industrial Sewing", "Juki", "DDL-9000C", 700, "pieces/day", "Good", 3500, "offsite", 850000),
 (1, "Rod Rolling Mill Line", "Rolling Machines", "Danieli", "RM-250", 40, "tons/day", "Good", 55000, "onsite", 18000000),
 (1, "Hydraulic Metal Shearing Machine", "Metal Cutting", "Amada", "H-3013", 12, "tons/day", "Fair", 7000, "both", 1600000),
 (1, "CNC Press Brake", "Metal Processing", "Bystronic", "Xpert 80", 600, "bends/hour", "Excellent", 14000, "onsite", 6200000),
 (2, "Rotary Tablet Press", "Tablet Processing", "Fette", "P1200", 150000, "tablets/hour", "Excellent", 25000, "onsite", 9500000),
 (2, "Blister Packaging Machine", "Packaging", "Uhlmann", "B1240", 300, "blisters/min", "Good", 18000, "onsite", 5400000),
 (3, "Tray Dryer", "Drying", "Bühler", "TD-48", 500, "kg/batch", "Good", 4500, "both", 1000000),
 (3, "Optical Grain Sorter", "Sorting", "Satake", "FMS-2000", 6, "tons/hour", "Excellent", 11000, "onsite", 3800000),
 (3, "Pouch Packaging Machine", "Packaging", "Nichrome", "VFFS-300", 60, "pouches/min", "Fair", 3000, "offsite", 700000),
 (4, "Paper Slitter Rewinder", "Paper Rolling", "Goebel", "SR-1600", 25, "tons/day", "Good", 16000, "onsite", 5000000),
 (4, "Programmable Paper Guillotine", "Paper Cutting", "Polar", "N 115", 8, "tons/day", "Good", 5000, "both", 1400000),
 (5, "Injection Molding Machine 250T", "Injection Molding", "Haitian", "MA2500", 1200, "parts/hour", "Excellent", 13000, "onsite", 4800000),
 (5, "Extrusion Blow Molding Machine", "Blow Molding", "Bekum", "BA 25", 900, "bottles/hour", "Good", 9500, "onsite", 3600000)]

# Companies waiting in the verification queue, so an administrator has something to review.
QUEUE = [("provider", "newfactory@makron.demo", "Shitalakshya Engineering (Sample)", 1, "Narayanganj", "Dhaka", "Pending"),
 ("renter", "newbuyer@makron.demo", "Mahananda Builders (Sample)", 7, "Rajshahi", "Rajshahi", "Under Review")]
# Sample construction listings: provider index, name, category, brand, model, capacity, unit, condition, daily BDT, mode, price BDT
BUILD = [(1, "Self-Loading Concrete Mixer", "Concrete Mixing", "Ajax", "Argo 2000", 12, "m³/day", "Good", 9000, "both", 2800000),
 (1, "Vibratory Road Roller", "Compaction", "Sakai", "SV512", 8, "tons", "Fair", 11000, "offsite", 4200000)]

def main(reset=True):
    if reset:
        shutil.rmtree(db.UPLOADS, ignore_errors=True)
        if os.path.exists(os.path.join(db.DATA, "makron.db")): os.remove(os.path.join(db.DATA, "makron.db"))
    db.init(); from .app import app, INDUSTRIES
    c = db.connect(); pw = generate_password_hash(PASSWORD)
    def ins(t, **k): return c.execute(f"INSERT INTO {t}({','.join(k)}) VALUES({','.join('?'*len(k))})", list(k.values())).lastrowid
    for i, names in CATS.items():
        for n in names: ins("categories", industry=i, name=n)
    ins("settings", key="cancellation_policy", value="Cancellation requests are reviewed against the terms agreed by both parties. No refund is automatic or guaranteed.")
    ins("settings", key="require_approval", value="1")
    ins("settings", key="contact_email", value="support@makron.demo")
    ins("users", email="admin@makron.demo", name="Platform Admin", password=pw, role="admin", contact_verified=1)
    ids = []
    for role, rows in (("provider", PROVIDERS), ("renter", RENTERS)):
        for n, (email, name, ind, district, division, status) in enumerate(rows):
            uid = ins("users", email=email, name=name.split()[0] + " Manager", phone="01700-000000", password=pw, role=role, contact_verified=1)
            cid = ins("companies", user_id=uid, name=name, industry=INDUSTRIES[ind], subcategory=CATS[INDUSTRIES[ind]][0], district=district, division=division, city=district,
                      address=f"Plot {12+n}, BSCIC Industrial Area", contact=name.split()[0] + " Manager", phone="01700-000000", email=email,
                      reg_no=f"SAMPLE-REG-{uid:04d}", license_no=f"SAMPLE-TL-{uid:04d}", description="Fictional company created for the MAKRON demonstration.", status=status, sample=1)
            ids.append((uid, cid))
    for n, (role, email, name, ind, district, division, status) in enumerate(QUEUE):
        uid = ins("users", email=email, name=name.split()[0] + " Manager", phone="01700-000000", password=pw, role=role, contact_verified=1)
        cid = ins("companies", user_id=uid, name=name, industry=INDUSTRIES[ind], subcategory=CATS[INDUSTRIES[ind]][0], district=district, division=division, city=district,
                  address=f"Plot {40+n}, BSCIC Industrial Area", contact=name.split()[0] + " Manager", phone="01700-000000", email=email,
                  reg_no=f"SAMPLE-REG-{uid:04d}", license_no=f"SAMPLE-TL-{uid:04d}", description="Fictional company created for the MAKRON demonstration.", status=status, sample=1)
        ids.append((uid, cid))
    os.makedirs(db.UPLOADS, exist_ok=True)
    for uid, cid in ids:
        co = c.execute("SELECT name,reg_no,status FROM companies WHERE id=?", (cid,)).fetchone()
        c.execute("UPDATE companies SET caab_applicable='no', submitted_at=? WHERE id=?", (day(-130) + "T09:00:00", cid))
        stored = f"sample-registration-{uid}.pdf"
        with open(os.path.join(db.UPLOADS, stored), "wb") as f:
            f.write(pdf.build("SAMPLE DOCUMENT", "Fictional file for the demonstration. Not a real certificate.", [("Sample record", [("Company", co["name"]), ("Sample registration number", co["reg_no"])])]).read())
        ins("files", owner=uid, kind="doc", original="sample-registration.pdf", stored=stored, mime="application/pdf", doc_type="Company registration certificate",
            review="Accepted" if co["status"] == "Verified" else "Pending", at=day(-130) + "T09:00:00")
        ins("verification_events", company_id=cid, status=co["status"], note="Sample record", actor="Platform Admin" if co["status"] != "Pending" else "Company", at=day(-120 if co["status"] == "Verified" else -2) + " 10:00:00")
    mids = []
    for i, (p, name, cat, brand, model, cap, unit, cond, daily, mode, price) in enumerate(M + BUILD):
        mid = ins("machines", company_id=ids[p][1], name=name, industry="Construction" if i >= len(M) else INDUSTRIES[PROVIDERS[p][2]], category=cat, brand=brand, model=model, year=2018 + i % 6,
          purchase_date=day(-365 * (2 + i % 5)), price=price * 100, salvage=price * 10, life_years=10, description=f"Sample listing. {name} with unused production capacity available to rent.",
          function=cat, capacity=cap, capacity_unit=unit, condition=cond, last_service=day(-20 - i * 3), min_days=1, max_days=90, requirements="Trained operator and stable power supply.",
          power=f"{5 + i * 2} kW", operator="Operator available on request", safety="Sample record: not a real certificate", inspection="Sample inspection note", mode=mode,
          rent_type="fixed", hourly=daily * 100 // 8, daily=daily * 100, monthly=daily * 2400, agreement_duration="As per each rental request",
          t_operator="Provider supplies one operator", t_transport="Renter arranges and pays transport for off-site use", t_maintenance="Provider handles routine maintenance",
          t_damage="Renter pays for damage caused by misuse", t_return="Return in the same condition, allowing normal wear")
        ins("maintenance", machine_id=mid, date=day(-20 - i * 3), description="Scheduled service and lubrication", cost=(6000 + i * 700) * 100)
        mids.append(mid)
    c.execute("UPDATE machines SET rent_type='profit',hourly=NULL,daily=NULL,monthly=NULL,share_pct=30,profit_method='Net profit from output = sales value minus material, labour and power cost',payment_date='Within 15 days after completion',reporting='Renter submits a profit report',profit_advance=1000000 WHERE id=?", (mids[15],))
    ins("blocks", machine_id=mids[0], start=day(20), end=day(23), reason="Maintenance")

    users = {r["email"]: r["id"] for r in c.execute("SELECT id,email FROM users")}
    def client(email):
        k = app.test_client(); h = {"X-Makron": "1"}
        r = k.post("/api/login", json={"email": email, "password": PASSWORD}, headers=h); assert r.status_code == 200, r.json
        def post(url, **b):
            r = k.post(url, json=b, headers=h); assert r.status_code == 200, (url, b, r.json); return r.json
        return k, post
    clients = {e: client(e) for e in [x[0] for x in PROVIDERS + RENTERS]}
    def rental(renter, mi, start, length, stage, mode="onsite", shift=0, review=None):
        owner = PROVIDERS[M[mi][0]][0]; rk, rp = clients[renter]; pk, pp = clients[owner]
        rid = rp("/api/requests", machine_id=mids[mi], start=day(start), end=day(start + length - 1), mode=mode, usage="Sample production order", location="Sample location")["id"]
        act = f"/api/requests/{rid}/action"
        def done():
            if shift:
                c.execute("UPDATE requests SET start=?,end=? WHERE id=?", (day(start - shift), day(start - shift + length - 1), rid))
                a = c.execute("SELECT id,terms FROM agreements WHERE request_id=?", (rid,)).fetchone(); t = json.loads(a["terms"]); t.update(start=day(start - shift), end=day(start - shift + length - 1))
                c.execute("UPDATE agreements SET terms=? WHERE id=?", (json.dumps(t), a["id"]))
                c.execute("UPDATE payments SET paid_at=? WHERE request_id=? AND paid_at IS NOT NULL", (day(start - shift) + "T10:00:00", rid))
        if stage == "pending": return rid
        if stage == "negotiation": pp(act, action="propose", total=M[mi][8] * length * 110, note="Includes operator overtime"); return rid
        pp(act, action="accept")
        if stage == "accepted": return rid
        v = rk.get(f"/api/requests/{rid}").json["agreement"]["version"]
        pp(act, action="accept_agreement", version=v); rp(act, action="accept_agreement", version=v)
        if stage == "payment": return rid
        def pay(kind_due):
            for p in rk.get(f"/api/requests/{rid}").json["payments"]:
                if p["due"] == kind_due and p["status"] == "Due": rp(f"/api/payments/{p['id']}/pay", method="Demo bKash")
        pay("before_start")
        if stage == "confirmed": return rid
        pp(act, action="start")
        if stage == "active": done(); return rid
        pp(act, action="complete"); pay("after_completion")
        if review:
            rp(act, action="rate", rating=review[0], quality=review[0], reliability=5, communication=4, timeliness=review[0], body=review[1])
            pp(act, action="rate", rating=5, quality=5, reliability=5, communication=5, timeliness=4, body="Followed the agreed terms and returned on time.")
        done(); return rid
    R = [x[0] for x in RENTERS]
    rental(R[0], 0, 30, 5, "completed", shift=75, review=(5, "Sample review: the machine matched its listing and output was steady."))
    rental(R[0], 2, 40, 7, "completed", "offsite", shift=95, review=(4, "Sample review: good condition and clear handover."))
    rental(R[1], 5, 50, 6, "completed", shift=90, review=(4, "Sample review: reliable cutting, communication was quick."))
    rental(R[2], 9, 60, 10, "completed", shift=100, review=(5, "Sample review: helped us handle a seasonal order."))
    rental(R[2], 10, 70, 4, "completed", shift=100)
    rental(R[0], 1, 2, 6, "active", shift=3)
    rental(R[0], 6, 12, 3, "confirmed")
    rental(R[0], 7, 15, 2, "payment")
    rental(R[0], 3, 25, 10, "accepted", "offsite")
    rental(R[1], 4, 18, 3, "negotiation")
    rental(R[0], 0, 40, 4, "pending")
    rental(R[2], 11, 9, 5, "pending", "offsite")
    c.execute("UPDATE notifications SET read=1 WHERE id<(SELECT MAX(id)-12 FROM notifications)")
    # Date each sample review shortly after its rental ended
    c.execute("UPDATE reviews SET at=(SELECT date(r.end,'+1 day') FROM requests r WHERE r.id=reviews.request_id)||' 12:00:00'")
    photos.attach(c)
    c.close(); print(f"Seeded {len(M) + len(BUILD)} machines. Password for all demo accounts: {PASSWORD}")

if __name__ == "__main__": main()
