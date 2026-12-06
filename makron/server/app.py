import json, os, secrets, uuid
from datetime import date, datetime, timedelta
from functools import wraps
from flask import Flask, request, session, jsonify, send_file, send_from_directory, abort, g
from werkzeug.security import generate_password_hash, check_password_hash
from . import db, rules, pdf, bot

DEMO = os.environ.get("MAKRON_DEMO", "1") == "1"
DIST = os.path.join(db.ROOT, "web", "dist")
INDUSTRIES = ["Garments & Textile", "Steel & Re-rolling (Rod)", "Cement", "Pharmaceuticals", "Food & Agro-processing", "Pulp & Paper", "Plastics", "Construction", "Other"]
OPEN = ("Pending", "Under Review", "Negotiation")
DOC_TYPES = ["Company registration certificate", "Trade licence", "CAAB certificate", "Address proof", "Authorised person ID", "Other"]
SCORES = ("rating", "quality", "reliability", "communication", "timeliness")
WHY_VERIFY = "Verification confirms who each company is before machines and agreements change hands."

def secret():
    if os.environ.get("MAKRON_SECRET"): return os.environ["MAKRON_SECRET"]
    os.makedirs(db.DATA, exist_ok=True); p = os.path.join(db.DATA, "secret.key")
    if not os.path.exists(p):
        with open(p, "w") as f: f.write(secrets.token_hex(32))
        os.chmod(p, 0o600)
    return open(p).read()

app = Flask(__name__, static_folder=None)
app.config.update(SECRET_KEY=secret(), MAX_CONTENT_LENGTH=5 * 1024 * 1024, SESSION_COOKIE_SAMESITE="Lax",
                  SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SECURE=os.environ.get("MAKRON_HTTPS") == "1")
db.init()

# ---------- helpers ----------
class Bad(Exception):
    def __init__(s, msg, code=400): s.msg, s.code = msg, code
@app.errorhandler(Bad)
def on_bad(e): return jsonify(error=e.msg), e.code
@app.errorhandler(ValueError)
def on_value(e): return jsonify(error=str(e) if str(e).startswith(("Check", "End", "Rental", "Expected")) else "Invalid value"), 400
@app.errorhandler(413)
def too_big(e): return jsonify(error="File is larger than 5 MB"), 413

def con():
    if "db" not in g: g.db = db.connect()
    return g.db
@app.teardown_appcontext
def close(_):
    c = g.pop("db", None)
    if c:
        if c.in_transaction: c.rollback()
        c.close()
@app.before_request
def guard():
    if request.method != "GET" and request.path.startswith("/api/"):
        if request.headers.get("X-Makron") != "1": raise Bad("Missing request header", 403)   # CSRF defence
        if request.path != "/api/chat":       # chat only appends a log row and may wait on an AI service
            con().execute("BEGIN IMMEDIATE")  # serialise writes: no double booking or double payment
@app.after_request
def finish(r):
    c = g.get("db")
    if c and c.in_transaction:
        c.commit() if r.status_code < 400 else c.rollback()
    r.headers["X-Content-Type-Options"] = "nosniff"
    return r

def q(sql, *a): return [dict(r) for r in con().execute(sql, a)]
def one(sql, *a):
    r = con().execute(sql, a).fetchone(); return dict(r) if r else None
def run(sql, *a): return con().execute(sql, a).lastrowid
def insert(table, data):
    return run(f"INSERT INTO {table}({','.join(data)}) VALUES({','.join('?' * len(data))})", *data.values())
def update(table, id_, data):
    if data: run(f"UPDATE {table} SET {','.join(k + '=?' for k in data)} WHERE id=?", *data.values(), id_)
def body(): return request.get_json(silent=True) or {}
def need(data, *keys):
    for k in keys:
        if data.get(k) in (None, ""): raise Bad("Please fill in all required fields: " + k.replace("_", " "))
def integer(v, name, low=0):
    try: n = int(v)
    except (TypeError, ValueError): raise Bad("Enter a valid number: " + name)
    if n < low or n > 10**14: raise Bad("Enter a valid number: " + name)
    return n
def iso(v):
    try: return date.fromisoformat(v).isoformat()
    except (TypeError, ValueError): raise Bad("Enter a valid date")

def user():
    uid = session.get("uid")
    u = one("SELECT * FROM users WHERE id=?", uid) if uid else None
    return None if not u or u["suspended"] else u
def auth(*roles):
    def deco(fn):
        @wraps(fn)
        def inner(*a, **k):
            u = user()
            if not u: raise Bad("Please log in", 401)
            if roles and u["role"] not in roles: raise Bad("You do not have access to this action", 403)
            g.user = u; return fn(*a, **k)
        return inner
    return deco
def company_of(uid): return one("SELECT * FROM companies WHERE user_id=?", uid)
def public_user(u):
    return {**{k: u[k] for k in ("id", "email", "phone", "name", "role", "contact_verified")}, "company": company_of(u["id"])}
def notify(uid, text, link): insert("notifications", {"user_id": uid, "text": text, "link": link})
def setting(key, default=""):
    r = one("SELECT value FROM settings WHERE key=?", key); return r["value"] if r else default
def save_password(p):
    if len(p or "") < 8: raise Bad("Password must be at least 8 characters")
    return generate_password_hash(p)

# ---------- auth ----------
COMPANY = ["name", "industry", "subcategory", "address", "division", "district", "city", "contact", "phone", "email", "reg_no", "license_no", "description", "caab_applicable", "caab_no"]
REQUIRED = [("name", "Registered Company Name"), ("reg_no", "Company Registration Number"), ("industry", "Industry"), ("address", "Company Address"), ("district", "District"),
            ("contact", "Contact Person"), ("phone", "Phone Number"), ("email", "Company Email")]
IDENTITY = ("name", "reg_no", "license_no", "address", "district", "caab_applicable", "caab_no")
def company_data(data, company_id=0):
    d = {k: str(data.get(k) or "").strip()[:1000] for k in COMPANY}
    missing = [label for k, label in REQUIRED if not d[k]]
    if d["caab_applicable"] not in ("yes", "no"): missing.append("CAAB applicability")
    if d["caab_applicable"] == "yes" and not d["caab_no"]: missing.append("CAAB Number")
    if missing: raise Bad("Please fill in all required fields: " + ", ".join(missing))
    if d["industry"] not in INDUSTRIES: raise Bad("Choose a valid industry")
    mail = d["email"].split("@")
    if len(mail) != 2 or not mail[0] or "." not in mail[1] or " " in d["email"]: raise Bad("Enter a valid company email")
    if not 7 <= sum(ch.isdigit() for ch in d["phone"]) <= 15: raise Bad("Enter a valid phone number (7 to 15 digits)")
    if len(d["reg_no"]) < 3: raise Bad("Enter a valid company registration number")
    if d["caab_applicable"] == "no": d["caab_no"] = ""
    elif len(d["caab_no"]) < 3: raise Bad("Enter a valid CAAB number")
    if one("SELECT 1 FROM companies WHERE lower(trim(reg_no))=? AND id!=?", d["reg_no"].lower(), company_id): raise Bad("This registration number is already used by another company")
    return d

def history(cid, status, note="", checks=""):
    insert("verification_events", {"company_id": cid, "status": status, "note": note, "actor": g.user["name"] if g.get("user") else "Company", "checks": checks})
def required_docs(c): return DOC_TYPES[:1] + (["CAAB certificate"] if c["caab_applicable"] == "yes" else [])
def docs_of(uid): return q("SELECT id,original,kind,doc_type,review,note FROM files WHERE owner=? AND kind='doc' ORDER BY id", uid)
def missing_docs(c, states=("Pending", "Accepted")):
    have = {f["doc_type"] for f in docs_of(c["user_id"]) if f["review"] in states}
    return [d for d in required_docs(c) if d not in have]
def checklist(c): return ["identity", "registration", "address", "contact"] + (["caab"] if c["caab_applicable"] == "yes" else [])
def verified(uid): return company_of(uid)["status"] == "Verified"

@app.post("/api/register")
def register():
    b = body(); need(b, "email", "password", "name", "role")
    if b["role"] not in ("provider", "renter"): raise Bad("Choose your role")
    email = b["email"].strip().lower()
    if "@" not in email: raise Bad("Enter a valid email")
    if one("SELECT 1 FROM users WHERE email=?", email): raise Bad("This email is already registered")
    data = company_data(b.get("company") or {})
    uid = insert("users", {"email": email, "name": b["name"], "phone": b.get("phone", ""), "role": b["role"], "password": save_password(b["password"])})
    insert("companies", {**data, "user_id": uid, "requirements": json.dumps(b.get("requirements") or {})})
    session.clear(); session["uid"] = uid
    return public_user(one("SELECT * FROM users WHERE id=?", uid))

FAILS = {}
@app.post("/api/login")
def login():
    b = body(); email = str(b.get("email", "")).strip().lower()
    key = (request.remote_addr, email); now = datetime.now().timestamp()
    recent = [t for t in FAILS.get(key, []) if now - t < 300]
    if len(recent) >= 8: raise Bad("Too many attempts. Try again in a few minutes", 429)
    u = one("SELECT * FROM users WHERE email=?", email)
    if not u or not check_password_hash(u["password"], str(b.get("password", ""))):
        FAILS[key] = recent + [now]; raise Bad("Incorrect email or password", 401)
    if u["suspended"]: raise Bad("This account is suspended", 403)
    session.clear(); session["uid"] = u["id"]; return public_user(u)

@app.post("/api/logout")
def logout(): session.clear(); return {}
@app.get("/api/me")
def me():
    u = user()
    if not u: return jsonify(None)
    return {**public_user(u), "unread": one("SELECT COUNT(*) n FROM notifications WHERE user_id=? AND read=0", u["id"])["n"]}

@app.post("/api/verify/send")
@auth()
def verify_send():
    code = f"{secrets.randbelow(10**6):06d}"
    update("users", g.user["id"], {"code": code})
    return {"demo_code": code if DEMO else None}
@app.post("/api/verify/confirm")
@auth()
def verify_confirm():
    if not g.user["code"] or body().get("code") != g.user["code"]: raise Bad("Incorrect code")
    update("users", g.user["id"], {"contact_verified": 1, "code": None}); return {}
@app.post("/api/forgot")
def forgot():
    u = one("SELECT * FROM users WHERE email=?", str(body().get("email", "")).strip().lower())
    token = None
    if u and u["role"] != "admin":
        token = secrets.token_urlsafe(24)
        update("users", u["id"], {"reset_token": token, "reset_expires": (datetime.now() + timedelta(minutes=30)).isoformat()})
    return {"demo_token": token if DEMO else None}
@app.post("/api/reset")
def reset():
    b = body()
    u = one("SELECT * FROM users WHERE reset_token=?", b.get("token") or "-")
    if not u or u["reset_expires"] < datetime.now().isoformat(): raise Bad("Reset link is invalid or expired")
    update("users", u["id"], {"password": save_password(b.get("password")), "reset_token": None}); return {}

@app.put("/api/company")
@auth("provider", "renter")
def edit_company():
    b = body(); c = company_of(g.user["id"]); data = company_data(b, c["id"])
    if b.get("logo_id"): data["logo_id"] = own_file(b["logo_id"])["id"]
    if "requirements" in b: data["requirements"] = json.dumps(b["requirements"])
    old = {**c, "caab_applicable": c["caab_applicable"] or "no"}
    if any(data[k] != (old[k] or "") for k in IDENTITY) and c["status"] in ("Verified", "Pending", "Under Review"):
        data["status"] = "Unverified" if c["status"] == "Verified" else "Pending"
        history(c["id"], data["status"], "Identity details were changed by the company")
    update("companies", c["id"], data); return company_of(g.user["id"])
@app.get("/api/company/verification")
@auth("provider", "renter")
def my_verification():
    c = company_of(g.user["id"])
    return {"status": c["status"], "note": c["review_note"], "required": required_docs(c), "missing": missing_docs(c), "types": DOC_TYPES,
            "documents": docs_of(g.user["id"]), "history": q("SELECT status,note,at FROM verification_events WHERE company_id=? ORDER BY id DESC", c["id"])}
@app.post("/api/company/submit")
@auth("provider", "renter")
def submit_company():
    c = company_of(g.user["id"])
    if c["status"] in ("Pending", "Under Review"): raise Bad("Your verification request is already with the administrator")
    if c["status"] == "Verified": raise Bad("Your company is already verified")
    company_data(c, c["id"])
    missing = missing_docs(c)
    if missing: raise Bad("Upload these documents before submitting: " + ", ".join(missing))
    update("companies", c["id"], {"status": "Pending", "review_note": "", "submitted_at": datetime.now().isoformat(timespec="seconds")})
    history(c["id"], "Pending", "Submitted for verification")
    for a in q("SELECT id FROM users WHERE role='admin'"): notify(a["id"], "A company is waiting for verification", "/admin/companies")
    return {}

# ---------- files ----------
MAGIC = {b"\x89PNG": ("png", "image/png"), b"\xff\xd8\xff": ("jpg", "image/jpeg"), b"%PDF": ("pdf", "application/pdf")}
def own_file(fid):
    f = one("SELECT * FROM files WHERE id=? AND owner=?", fid, g.user["id"])
    if not f: raise Bad("File not found")
    return f
@app.post("/api/upload")
@auth()
def upload():
    f = request.files.get("file"); kind = request.form.get("kind")
    if not f or kind not in ("doc", "photo", "logo", "evidence"): raise Bad("Choose a file")
    head = f.stream.read(4); f.stream.seek(0)
    found = next((v for k, v in MAGIC.items() if head.startswith(k)), None)
    if not found or (kind in ("photo", "logo") and found[0] == "pdf"): raise Bad("Only PNG, JPG or PDF files are allowed (photos: PNG or JPG)")
    stored = f"{uuid.uuid4().hex}.{found[0]}"; f.save(os.path.join(db.UPLOADS, stored))
    doc_type = request.form.get("doc_type") if request.form.get("doc_type") in DOC_TYPES else "Other"
    return {"id": insert("files", {"owner": g.user["id"], "kind": kind, "original": f.filename[:120], "stored": stored, "mime": found[1],
                                   "doc_type": doc_type if kind == "doc" else "", "at": datetime.now().isoformat(timespec="seconds")})}
@app.get("/api/documents")
@auth()
def documents(): return docs_of(g.user["id"])
@app.get("/files/<int:fid>")
def get_file(fid):
    f = one("SELECT * FROM files WHERE id=?", fid)
    if not f: abort(404)
    if f["kind"] not in ("photo", "logo"):
        u = user()
        allowed = u and (u["role"] == "admin" or u["id"] == f["owner"] or one(
            "SELECT 1 FROM disputes d JOIN requests r ON r.id=d.request_id WHERE d.evidence_id=? AND ? IN(r.renter_id,r.provider_id)", fid, u["id"]))
        if not allowed: abort(403)
    return send_from_directory(db.UPLOADS, f["stored"], mimetype=f["mime"])

# ---------- machines ----------
def busy(mid, start, end, skip=0):
    rows = q(f"SELECT start,end FROM requests WHERE machine_id=? AND id!=? AND status IN{rules.BLOCKING}", mid, skip) + q("SELECT start,end FROM blocks WHERE machine_id=?", mid)
    return any(rules.overlaps(start, end, r["start"], r["end"]) for r in rows)
SELECT = """SELECT m.*, c.name provider, c.user_id provider_id, c.district, c.division, c.status verification,
 (SELECT ROUND(AVG(rating),1) FROM reviews v WHERE v.machine_id=m.id AND v.target=c.user_id AND v.hidden=0) rating,
 (SELECT COUNT(*) FROM reviews v WHERE v.machine_id=m.id AND v.target=c.user_id AND v.hidden=0) review_count
 FROM machines m JOIN companies c ON c.id=m.company_id JOIN users u ON u.id=c.user_id """
PRIVATE = ("price", "salvage", "life_years", "purchase_date")
def shape(m, owner=False):
    m["photos"] = json.loads(m["photos"] or "[]")
    today = date.today().isoformat()
    m["available_today"] = not busy(m["id"], today, today)
    if not owner:
        for k in PRIVATE: m.pop(k, None)
    return m
def rate_of(m): return next(((u, m[u]) for u in ("daily", "hourly", "monthly") if m.get(u)), (None, None))
def per_day(m):
    u, v = rate_of(m)
    if m["rent_type"] != "fixed" or not v: return None
    return v * rules.HOURS_PER_DAY if u == "hourly" else v // 30 if u == "monthly" else v
LIVE = "m.status='approved' AND m.active=1 AND u.suspended=0 AND c.status='Verified'"
def listed(): return q(SELECT + "WHERE " + LIVE)
def visible_machine(mid):
    """The machine if the current visitor may see it, plus whether they own or administer it."""
    m = one(SELECT + "WHERE m.id=?", mid)
    if not m: raise Bad("Machine not found", 404)
    u = user(); owner = bool(u and (u["id"] == m["provider_id"] or u["role"] == "admin"))
    if not owner and not one(SELECT + "WHERE m.id=? AND " + LIVE, mid) and not (u and one("SELECT 1 FROM requests WHERE machine_id=? AND renter_id=?", mid, u["id"])):
        raise Bad("Machine not found", 404)
    return m, u, owner

@app.get("/api/meta")
def meta():
    return {"industries": INDUSTRIES, "categories": q("SELECT * FROM categories ORDER BY industry,id"), "demo": DEMO, "chat_engine": "ai" if bot.ai_enabled() else "rules",
            "policy": setting("cancellation_policy"), "contact": setting("contact_email")}

@app.get("/api/machines")
def machines():
    a = request.args; out = []
    for m in listed():
        m = shape(m); m["per_day"] = per_day(m)
        if a.get("q") and a["q"].lower() not in " ".join(str(m[k]) for k in ("name", "brand", "category", "provider", "district")).lower(): continue
        if any(a.get(k) and m[k] != a[k] for k in ("industry", "category", "condition")): continue
        if a.get("location") and a["location"].lower() not in (m["district"] + " " + m["division"]).lower(): continue
        if a.get("mode") and m["mode"] not in (a["mode"], "both"): continue
        if a.get("min") and (m["per_day"] is None or m["per_day"] < float(a["min"]) * 100): continue
        if a.get("max") and (m["per_day"] is None or m["per_day"] > float(a["max"]) * 100): continue
        if a.get("capacity") and m["capacity"] < float(a["capacity"]): continue
        if a.get("start") and a.get("end"):
            if busy(m["id"], iso(a["start"]), iso(a["end"])): continue
        elif a.get("available") and not m["available_today"]: continue
        out.append(m)
    sort = a.get("sort", "recent")
    if sort in ("low", "high"):
        priced = sorted([m for m in out if m["per_day"] is not None], key=lambda m: m["per_day"], reverse=sort == "high")
        out = priced + [m for m in out if m["per_day"] is None]
    elif sort == "rating": out.sort(key=lambda m: m["rating"] or 0, reverse=True)
    elif sort == "near":
        me_ = user(); c = company_of(me_["id"]) if me_ else None
        near = a.get("near") or (c["district"] if c else "Dhaka")
        here = COORDS.get(near, COORDS["Dhaka"])
        out.sort(key=lambda m: sum((x - y) ** 2 for x, y in zip(COORDS.get(m["district"], (0, 0)), here)))
    else: out.sort(key=lambda m: m["id"], reverse=True)
    return out
COORDS = {"Dhaka": (23.81, 90.41), "Gazipur": (24.00, 90.42), "Narayanganj": (23.62, 90.50), "Chattogram": (22.36, 91.78), "Khulna": (22.85, 89.54),
          "Rajshahi": (24.37, 88.60), "Sylhet": (24.89, 91.87), "Bogura": (24.85, 89.37), "Cumilla": (23.46, 91.18), "Mymensingh": (24.75, 90.41),
          "Rangpur": (25.74, 89.28), "Barishal": (22.70, 90.37), "Narsingdi": (23.92, 90.72), "Jashore": (23.17, 89.21), "Pabna": (24.01, 89.25)}
@app.get("/api/districts")
def districts(): return COORDS

@app.get("/api/machines/<int:mid>")
def machine(mid):
    m, u, owner = visible_machine(mid)
    m = shape(m, owner); m["per_day"] = per_day(m)
    c = one("SELECT name,industry,district,division,description,status,sample FROM companies WHERE id=?", m["company_id"])
    cal = [{**r, "type": {"Active": "active", "Confirmed": "reserved"}.get(r.pop("status"), "pending")} for r in
           q("SELECT start,end,status FROM requests WHERE machine_id=? AND status IN('Confirmed','Active','Pending','Under Review','Negotiation','Accepted','Payment Pending')", mid)]
    cal += [{**r, "type": "maintenance" if r["reason"] == "Maintenance" else "blocked", "reason": r["reason"]} for r in q("SELECT id,start,end,reason FROM blocks WHERE machine_id=?", mid)]
    return {**m, "company": c, "calendar": cal, "owner": owner,
            "maintenance": q("SELECT date,description" + (",cost" if owner else "") + " FROM maintenance WHERE machine_id=? ORDER BY date DESC", mid),
            "can_review": (one("""SELECT r.id FROM requests r WHERE r.machine_id=? AND r.renter_id=? AND r.status='Completed'
                AND NOT EXISTS(SELECT 1 FROM reviews v WHERE v.request_id=r.id AND v.author=r.renter_id) ORDER BY r.id DESC""", mid, u["id"]) or {}).get("id") if u else None,
            "saved": bool(u and one("SELECT 1 FROM saved WHERE user_id=? AND machine_id=?", u["id"], mid))}

REVIEW_ORDER = {"recent": "v.at DESC, v.id DESC", "high": "v.rating DESC, v.at DESC, v.id DESC", "low": "v.rating ASC, v.at DESC, v.id DESC"}
@app.get("/api/machines/<int:mid>/reviews")
def machine_reviews(mid):
    m, u, _ = visible_machine(mid)
    where = "v.machine_id=? AND v.target=? AND v.hidden=0"
    items = q(f"""SELECT v.id,v.author,v.rating,v.body,v.quality,v.reliability,v.communication,v.timeliness,v.at,v.updated,c.name author_name
        FROM reviews v JOIN companies c ON c.user_id=v.author WHERE {where} ORDER BY {REVIEW_ORDER.get(request.args.get("sort"), REVIEW_ORDER["recent"])}""", mid, m["provider_id"])
    for r in items: r["mine"] = bool(u and r.pop("author") == u["id"]); r.pop("author", None)
    return {"average": m["rating"], "count": len(items), "breakdown": [{"stars": n, "count": sum(1 for r in items if r["rating"] == n)} for n in (5, 4, 3, 2, 1)], "items": items}

def review_scores(b):
    scores = {k: integer(b.get(k), k, 1) for k in SCORES}
    if max(scores.values()) > 5: raise Bad("Ratings are from 1 to 5")
    return scores
def own_review(vid):
    v = one("SELECT * FROM reviews WHERE id=? AND author=?", vid, g.user["id"])
    if not v: raise Bad("Review not found", 404)
    if v["hidden"]: raise Bad("An administrator hid this review, so it cannot be changed", 403)
    return v
@app.put("/api/reviews/<int:vid>")
@auth("provider", "renter")
def edit_review(vid):
    own_review(vid); b = body()
    update("reviews", vid, {**review_scores(b), "body": str(b.get("body") or "")[:1000], "updated": datetime.now().isoformat(timespec="seconds")}); return {}
@app.delete("/api/reviews/<int:vid>")
@auth("provider", "renter")
def delete_own_review(vid): own_review(vid); run("DELETE FROM reviews WHERE id=?", vid); return {}

TEXT = ["name", "industry", "category", "brand", "model", "description", "function", "capacity_unit", "condition", "requirements", "power", "operator",
        "safety", "inspection", "mode", "rent_type", "profit_method", "payment_date", "reporting", "agreement_duration",
        "t_operator", "t_transport", "t_maintenance", "t_damage", "t_return"]
def machine_data(b):
    need(b, "name", "industry", "category", "brand", "model", "year", "purchase_date", "price", "life_years", "description", "capacity",
         "capacity_unit", "condition", "min_days", "max_days", "mode", "rent_type", "t_operator", "t_transport", "t_maintenance", "t_damage", "t_return", "agreement_duration")
    if b["industry"] not in INDUSTRIES or b["mode"] not in ("onsite", "offsite", "both") or b["rent_type"] not in ("fixed", "profit"): raise Bad("Invalid value")
    m = {k: str(b.get(k) or "")[:2000] for k in TEXT}
    m.update(year=integer(b["year"], "year", 1950), purchase_date=iso(b["purchase_date"]), price=integer(b["price"], "price", 1),
             salvage=integer(b.get("salvage") or 0, "salvage"), life_years=float(b["life_years"]), capacity=float(b["capacity"]),
             min_days=integer(b["min_days"], "minimum days", 1), max_days=integer(b["max_days"], "maximum days", 1),
             last_service=iso(b["last_service"]) if b.get("last_service") else None)
    if m["min_days"] > m["max_days"]: raise Bad("Minimum duration cannot exceed maximum duration")
    if m["purchase_date"] > date.today().isoformat(): raise Bad("Purchase date cannot be in the future")
    rules.depreciation(m["price"], m["salvage"], m["life_years"], m["purchase_date"])
    for k in ("hourly", "daily", "monthly"): m[k] = integer(b[k], k, 1) if b.get(k) else None
    m["profit_advance"] = integer(b.get("profit_advance") or 0, "advance")
    if m["rent_type"] == "fixed":
        if not rate_of(m)[0]: raise Bad("Enter at least one rental rate")
        m["share_pct"] = None; m["profit_advance"] = 0
    else:
        need(b, "share_pct", "profit_method", "payment_date", "reporting")
        m["share_pct"] = float(b["share_pct"])
        if not 0 < m["share_pct"] < 100: raise Bad("Provider percentage must be between 0 and 100")
        m["hourly"] = m["daily"] = m["monthly"] = None
    m["photos"] = json.dumps([own_file(i)["id"] for i in (b.get("photos") or [])[:6]])
    return m

@app.post("/api/machines")
@auth("provider")
def add_machine():
    m = machine_data(body()); c = company_of(g.user["id"])
    draft = c["status"] != "Verified"          # saved, but hidden until the company is verified and publishes it
    m.update(company_id=c["id"], status="pending" if setting("require_approval") == "1" else "approved", active=0 if draft else 1)
    mid = insert("machines", m)
    return {"id": mid, "status": m["status"], "draft": draft}
def mine(mid):
    m = one(SELECT + "WHERE m.id=?", mid)
    if not m or m["provider_id"] != g.user["id"]: raise Bad("Machine not found", 404)
    return m
@app.put("/api/machines/<int:mid>")
@auth("provider")
def edit_machine(mid):
    old = mine(mid); m = machine_data(body())
    if old["status"] == "rejected": m["status"] = "pending"
    update("machines", mid, m); return {"id": mid}
@app.post("/api/machines/<int:mid>/toggle")
@auth("provider")
def toggle(mid):
    m = mine(mid)
    if not m["active"] and not verified(g.user["id"]): raise Bad("Your company must be verified before a listing can be published. " + WHY_VERIFY, 403)
    update("machines", mid, {"active": 0 if m["active"] else 1}); return {}
@app.get("/api/my/machines")
@auth("provider")
def my_machines():
    return [shape(m, True) for m in q(SELECT + "WHERE c.user_id=? ORDER BY m.id DESC", g.user["id"])]
@app.post("/api/machines/<int:mid>/block")
@auth("provider")
def block(mid):
    mine(mid); b = body(); s, e = iso(b.get("start")), iso(b.get("end")); rules.days(s, e)
    if busy(mid, s, e): raise Bad("These dates already have a booking or block")
    insert("blocks", {"machine_id": mid, "start": s, "end": e, "reason": "Maintenance" if b.get("reason") == "Maintenance" else "Personal use"}); return {}
@app.delete("/api/blocks/<int:bid>")
@auth("provider")
def unblock(bid):
    b = one("SELECT * FROM blocks WHERE id=?", bid)
    if not b: raise Bad("Not found", 404)
    mine(b["machine_id"]); run("DELETE FROM blocks WHERE id=?", bid); return {}
@app.post("/api/machines/<int:mid>/maintenance")
@auth("provider")
def add_maintenance(mid):
    mine(mid); b = body(); need(b, "date", "description")
    insert("maintenance", {"machine_id": mid, "date": iso(b["date"]), "description": b["description"][:500], "cost": integer(b.get("cost") or 0, "cost")})
    run("UPDATE machines SET last_service=MAX(COALESCE(last_service,''),?) WHERE id=?", iso(b["date"]), mid); return {}

def asset(m):
    log = q("SELECT date,description,cost FROM maintenance WHERE machine_id=? ORDER BY date DESC", m["id"])
    year = (date.today() - timedelta(days=365)).isoformat()
    return {"id": m["id"], "name": m["name"], "condition": m["condition"], "purchase_date": m["purchase_date"],
            **rules.depreciation(m["price"], m["salvage"], m["life_years"], m["purchase_date"]),
            "maintenance_total": sum(x["cost"] for x in log), "maintenance_year": sum(x["cost"] for x in log if x["date"] >= year), "log": log}
@app.get("/api/assets")
@auth("provider")
def assets(): return [asset(m) for m in q(SELECT + "WHERE c.user_id=?", g.user["id"])]
@app.put("/api/assets/<int:mid>")
@auth("provider")
def edit_asset(mid):
    m = mine(mid); b = body()
    data = {"price": integer(b.get("cost"), "price", 1), "salvage": integer(b.get("salvage"), "salvage"), "life_years": float(b.get("life_years") or 0),
            "purchase_date": iso(b.get("purchase_date")), "condition": str(b.get("condition") or m["condition"])}
    rules.depreciation(data["price"], data["salvage"], data["life_years"], data["purchase_date"])
    update("machines", mid, data); return {}
@app.post("/api/price-suggestion")
@auth("provider")
def price():
    b = body()
    return rules.suggest_price(*(integer(b.get(k) or 0, k) for k in ("annual_dep", "annual_maint", "rental_days", "power_day", "operator_day")), float(b.get("margin") or 0))

@app.post("/api/saved/<int:mid>")
@auth("renter")
def save_toggle(mid):
    if not run_count("DELETE FROM saved WHERE user_id=? AND machine_id=?", g.user["id"], mid): insert("saved", {"user_id": g.user["id"], "machine_id": mid})
    return {}
def run_count(sql, *a): return con().execute(sql, a).rowcount
@app.get("/api/saved")
@auth("renter")
def saved():
    ids = {r["machine_id"] for r in q("SELECT machine_id FROM saved WHERE user_id=?", g.user["id"])}
    return [shape(m) for m in listed() if m["id"] in ids]

@app.post("/api/match")
def matching():
    b = body()
    if b.get("budget"): b["budget"] = integer(b["budget"], "budget")
    span = rules.days(iso(b["start"]), iso(b["end"])) if b.get("start") and b.get("end") else 1
    out = []
    for m in listed():
        m = shape(m); p = per_day(m); m["per_day"] = p; m["estimate"] = p * span if p is not None else None
        free = not (b.get("start") and b.get("end")) or not busy(m["id"], b["start"], b["end"])
        m["score"], m["why"], m["miss"] = rules.match(m, b, free); out.append(m)
    return sorted([m for m in out if m["score"] > 0], key=lambda m: -m["score"])[:8]

# ---------- visitor assistant ----------
CHATS = {}
@app.post("/api/chat")
def chat():
    now = datetime.now().timestamp(); key = request.remote_addr
    recent = [t for t in CHATS.get(key, []) if now - t < 60]
    if len(recent) >= 30: raise Bad("Too many messages. Please wait a minute", 429)
    CHATS[key] = recent + [now]
    b = body(); message = str(b.get("message") or "").strip()[:500]
    if not message: raise Bad("Type a message")
    machines = [{**shape(m), "per_day": per_day(m)} for m in listed()]
    categories = q("SELECT industry,name FROM categories")
    ai = bot.ai_intent(message, INDUSTRIES, categories) if bot.ai_enabled() else None
    out = bot.respond(message, b.get("lang"), b.get("context"), machines, INDUSTRIES, COORDS, ai)
    insert("chat_logs", {"query": bot.redact(message), "lang": out["lang"], "engine": out["engine"], "outcome": out["outcome"],
                         "industry": out["context"].get("industry", ""), "category": out["context"].get("category", ""), "results": len(out["machines"])})
    return out

# ---------- requests, agreements, payments ----------
def event(r, status, note=""):
    update("requests", r["id"], {"status": status}); r["status"] = status
    insert("events", {"request_id": r["id"], "status": status, "note": note, "actor": g.user["name"]})
def tell(r, text, to=None):
    if to is None: to = r["provider_id"] if g.user["id"] == r["renter_id"] else r["renter_id"]
    notify(to, text, f"/requests/{r['id']}")
def get_request(rid):
    r = one("SELECT * FROM requests WHERE id=?", rid)
    u = g.user
    if not r or (u["role"] != "admin" and u["id"] not in (r["renter_id"], r["provider_id"])): raise Bad("Request not found", 404)
    return r
def latest(rid): return one("SELECT * FROM agreements WHERE request_id=? ORDER BY version DESC LIMIT 1", rid)

def make_agreement(r, extra=None):
    m = one("SELECT * FROM machines WHERE id=?", r["machine_id"]); old = latest(r["id"])
    prev = json.loads(old["terms"]) if old else {}
    def co(uid):
        c = company_of(uid); return {k: c[k] for k in ("name", "address", "district", "contact", "phone", "reg_no", "license_no", "status")}
    plan = rules.schedule(r["rent_type"], r["mode"], r["total"], r["advance"])
    first = sum(a for _, a, due in plan if due == "before_start")
    t = {"provider": co(r["provider_id"]), "renter": co(r["renter_id"]),
         "machine": f"{m['name']} ({m['brand']} {m['model']}, {m['year']})", "machine_id": f"MKR-M-{m['id']:05d}",
         "start": r["start"], "end": r["end"], "days": rules.days(r["start"], r["end"]), "mode": r["mode"], "location": r["location"],
         "rent_type": r["rent_type"], "unit": r["unit"], "units": r["units"], "total": r["total"], "advance": first,
         "remaining": (r["total"] - first) if r["rent_type"] == "fixed" else None,
         "payment_method": ("100% of the agreed rental charge before collecting the machine" if r["mode"] == "offsite" else "40% advance before usage, remaining 60% after the work is finished")
            if r["rent_type"] == "fixed" else "Profit share. Any agreed advance is paid before start and credited against the provider's share",
         "share_pct": m["share_pct"] if r["rent_type"] == "profit" else None,
         "profit_method": m["profit_method"] if r["rent_type"] == "profit" else None,
         "payment_date": m["payment_date"] if r["rent_type"] == "profit" else None,
         "reporting": m["reporting"] if r["rent_type"] == "profit" else None,
         "transport": m["t_transport"], "operator": m["t_operator"], "maintenance": m["t_maintenance"], "damage": m["t_damage"], "return": m["t_return"],
         "cancellation": prev.get("cancellation") or setting("cancellation_policy"), "additional": prev.get("additional") or r["notes"] or ""}
    t.update(extra or {})
    insert("agreements", {"request_id": r["id"], "version": (old["version"] + 1) if old else 1, "terms": json.dumps(t)})

@app.post("/api/requests")
@auth("renter")
def new_request():
    b = body(); need(b, "machine_id", "start", "end", "mode", "usage", "location")
    m = one(SELECT + "WHERE m.id=? AND " + LIVE, b["machine_id"])
    if not m: raise Bad("Machine not found", 404)
    s, e = iso(b["start"]), iso(b["end"]); n = rules.days(s, e)
    if s < date.today().isoformat(): raise Bad("Start date cannot be in the past")
    if not m["min_days"] <= n <= m["max_days"]: raise Bad(f"Rental duration must be between {m['min_days']} and {m['max_days']} days")
    if b["mode"] not in ("onsite", "offsite") or m["mode"] not in (b["mode"], "both"): raise Bad("This usage option is not offered for this machine")
    if busy(m["id"], s, e): raise Bad("The machine is not available on these dates")
    r = {"machine_id": m["id"], "renter_id": g.user["id"], "provider_id": m["provider_id"], "start": s, "end": e, "mode": b["mode"], "rent_type": m["rent_type"],
         "usage": b["usage"][:1000], "location": b["location"][:300], "notes": str(b.get("notes") or "")[:1000], "status": "Pending"}
    if m["rent_type"] == "fixed":
        unit = b.get("unit") or rate_of(m)[0]
        if unit not in ("hourly", "daily", "monthly") or not m[unit]: raise Bad("This rate is not offered")
        hours = integer(b.get("hours") or rules.HOURS_PER_DAY, "hours", 1)
        if hours > 24: raise Bad("Enter a valid number: hours")
        units = rules.units_for(unit, s, e, hours); r.update(unit=unit, units=units, total=units * m[unit])
    else: r.update(unit="profit", units=n, total=0, advance=m["profit_advance"])
    r["id"] = insert("requests", r); event(r, "Pending", "Request sent"); tell(r, "New rental request received")
    return {"id": r["id"]}

LIST = """SELECT r.*, m.name machine, p.name provider, n.name renter FROM requests r JOIN machines m ON m.id=r.machine_id
 JOIN companies p ON p.user_id=r.provider_id JOIN companies n ON n.user_id=r.renter_id """
@app.get("/api/requests")
@auth("provider", "renter")
def requests_(): return q(LIST + "WHERE ? IN(r.renter_id,r.provider_id) ORDER BY r.id DESC", g.user["id"])
@app.get("/api/requests/<int:rid>")
@auth()
def request_detail(rid):
    get_request(rid); r = one(LIST + "WHERE r.id=?", rid); a = latest(rid)
    if a: a["terms"] = json.loads(a["terms"])
    r["proposal"] = json.loads(r["proposal"]) if r["proposal"] else None
    return {**r, "provider_status": company_of(r["provider_id"])["status"], "renter_status": company_of(r["renter_id"])["status"], "agreement": a, "events": q("SELECT * FROM events WHERE request_id=? ORDER BY id", rid),
            "messages": q("SELECT x.*,u.name FROM messages x JOIN users u ON u.id=x.sender WHERE request_id=? ORDER BY x.id", rid),
            "payments": q("SELECT * FROM payments WHERE request_id=? ORDER BY id", rid),
            "reviews": q("SELECT * FROM reviews WHERE request_id=? AND (hidden=0 OR author=? OR ?='admin')", rid, g.user["id"], g.user["role"]), "disputes": q("SELECT * FROM disputes WHERE request_id=?", rid)}

@app.post("/api/requests/<int:rid>/action")
@auth("provider", "renter")
def action(rid):
    r = get_request(rid); b = body(); act = b.get("action")
    is_p = g.user["id"] == r["provider_id"]
    def only(provider=None, statuses=None):
        if provider is not None and provider != is_p: raise Bad("You do not have access to this action", 403)
        if statuses and r["status"] not in statuses: raise Bad("This action is not allowed at the current status")
    def accept_terms(note):
        if busy(r["machine_id"], r["start"], r["end"], rid): raise Bad("The machine is not available on these dates")
        make_agreement(r); event(r, "Accepted", note); tell(r, "Request accepted. Please review and accept the agreement")
    if act == "message":
        need(b, "body"); insert("messages", {"request_id": rid, "sender": g.user["id"], "body": b["body"][:2000]}); tell(r, "New message")
    elif act == "review": only(True, ("Pending",)); event(r, "Under Review")
    elif act == "clarify":
        only(True, OPEN); need(b, "body"); insert("messages", {"request_id": rid, "sender": g.user["id"], "body": b["body"][:2000]})
        event(r, "Negotiation", "Clarification requested"); tell(r, "The provider asked for clarification")
    elif act == "accept":
        only(True, ("Pending", "Under Review", "Negotiation"))
        if r["proposal"]: raise Bad("Waiting for the renter to answer your proposal")
        accept_terms("Accepted by provider")
    elif act == "reject": only(True, OPEN); event(r, "Rejected", str(b.get("note") or "")); tell(r, "Your rental request was rejected")
    elif act == "propose":
        only(True, OPEN); s, e = iso(b.get("start") or r["start"]), iso(b.get("end") or r["end"]); rules.days(s, e)
        if s < date.today().isoformat() or busy(r["machine_id"], s, e, rid): raise Bad("The machine is not available on these dates")
        p = {"start": s, "end": e, "note": str(b.get("note") or "")[:500],
             "total": integer(b.get("total"), "total", 1) if r["rent_type"] == "fixed" else 0}
        update("requests", rid, {"proposal": json.dumps(p)}); event(r, "Negotiation", "New terms proposed"); tell(r, "The provider proposed new terms")
    elif act in ("accept_proposal", "reject_proposal"):
        only(False, ("Negotiation",))
        if not r["proposal"]: raise Bad("There is no proposal to answer")
        p = json.loads(r["proposal"]); update("requests", rid, {"proposal": None})
        if act == "accept_proposal":
            ch = {k: p[k] for k in ("start", "end", "total")}
            n = rules.days(p["start"], p["end"])
            if (p["start"], p["end"]) != (r["start"], r["end"]) or p["total"] != r["total"]:
                ch.update(unit="agreed" if r["rent_type"] == "fixed" else "profit", units=n)
            update("requests", rid, ch); r.update(ch); accept_terms("Renter accepted the proposal")
        else: event(r, "Under Review", "Renter rejected the proposal"); tell(r, "The renter rejected your proposal")
    elif act == "revise":
        only(True, ("Accepted",)); a = latest(rid); t = json.loads(a["terms"])
        make_agreement(r, {k: str(b.get(k, t[k]))[:2000] for k in ("additional", "transport", "operator", "maintenance", "damage", "return")})
        event(r, "Accepted", "Agreement revised"); tell(r, "A new agreement version needs your acceptance")
    elif act == "accept_agreement":
        only(statuses=("Accepted",)); a = latest(rid)
        if b.get("version") != a["version"]: raise Bad("The agreement changed. Reload and review the latest version")
        if not verified(g.user["id"]): raise Bad("Your company must be verified before you can accept a rental agreement. " + WHY_VERIFY, 403)
        if not verified(r["renter_id"] if is_p else r["provider_id"]): raise Bad("The other company is not verified yet, so the agreement cannot be completed", 403)
        col = "provider_at" if is_p else "renter_at"
        if a[col]: raise Bad("You already accepted this version")
        a[col] = datetime.now().isoformat(timespec="seconds"); update("agreements", a["id"], {col: a[col]}); tell(r, "The other party accepted the agreement")
        if a["provider_at"] and a["renter_at"]:
            if busy(r["machine_id"], r["start"], r["end"], rid): raise Bad("The machine is not available on these dates")
            plan = rules.schedule(r["rent_type"], r["mode"], r["total"], r["advance"])
            for kind, amount, due in plan: insert("payments", {"request_id": rid, "kind": kind, "amount": amount, "due": due, "status": "Due" if due == "before_start" else "Scheduled"})
            if plan: event(r, "Payment Pending", "Both parties accepted"); tell(r, "Payment is now due", r["renter_id"])
            else: event(r, "Confirmed", "Both parties accepted. No advance agreed")
    elif act == "start":
        only(True, ("Confirmed",))
        if one("SELECT 1 FROM payments WHERE request_id=? AND due='before_start' AND status!='Paid'", rid): raise Bad("Required payment is not complete")
        if date.today().isoformat() < r["start"] and not DEMO: raise Bad("The rental period has not started")
        event(r, "Active", "Machine handed over"); tell(r, "Rental is now active")
    elif act == "complete":
        only(True, ("Active",)); event(r, "Completed", "Work finished")
        run("UPDATE payments SET status='Due' WHERE request_id=? AND status='Scheduled'", rid); tell(r, "Rental completed")
    elif act == "profit_report":
        only(False, ("Completed",))
        if r["rent_type"] != "profit" or one("SELECT 1 FROM payments WHERE request_id=? AND kind='profit_share'", rid): raise Bad("This action is not allowed at the current status")
        update("requests", rid, {"profit": integer(b.get("profit"), "profit")}); tell(r, "A profit report needs your confirmation")
    elif act == "profit_confirm":
        only(True, ("Completed",))
        if r["rent_type"] != "profit" or r["profit"] is None or one("SELECT 1 FROM payments WHERE request_id=? AND kind='profit_share'", rid): raise Bad("This action is not allowed at the current status")
        pct = json.loads(latest(rid)["terms"])["share_pct"]
        paid = one("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE request_id=? AND status='Paid'", rid)["s"]
        share, due = rules.profit_due(r["profit"], pct, paid)
        update("requests", rid, {"total": share})
        if due: insert("payments", {"request_id": rid, "kind": "profit_share", "amount": due, "due": "after_completion"}); tell(r, "Profit share payment is due")
    elif act == "cancel":
        need(b, "reason")
        if r["status"] in OPEN + ("Accepted", "Payment Pending"):
            run("UPDATE payments SET status='Void' WHERE request_id=? AND status!='Paid'", rid); event(r, "Cancelled", b["reason"][:500]); tell(r, "A rental was cancelled")
        elif r["status"] == "Confirmed": open_dispute(r, "Cancellation Request", b["reason"], None)
        else: raise Bad("This action is not allowed at the current status")
    elif act == "dispute":
        need(b, "category", "details")
        if b["category"] not in ("Machine Damage", "Machine Not Available", "Payment Issues", "Incorrect Machine Specifications", "Late Return", "Other"): raise Bad("Invalid value")
        open_dispute(r, b["category"], b["details"], own_file(b["evidence_id"])["id"] if b.get("evidence_id") else None)
    elif act == "rate":
        only(statuses=("Completed",))
        if one("SELECT 1 FROM reviews WHERE request_id=? AND author=?", rid, g.user["id"]): raise Bad("You already reviewed this rental")
        insert("reviews", {**review_scores(b), "at": datetime.now().isoformat(sep=" ", timespec="seconds"), "request_id": rid, "author": g.user["id"], "target": r["renter_id"] if is_p else r["provider_id"], "machine_id": r["machine_id"], "body": str(b.get("body") or "")[:1000]})
        tell(r, "You received a review")
    else: raise Bad("Unknown action")
    return {}
def open_dispute(r, category, details, evidence):
    insert("disputes", {"request_id": r["id"], "author": g.user["id"], "category": category, "details": details[:2000], "evidence_id": evidence})
    tell(r, "A dispute or cancellation request was opened")
    for a in q("SELECT id FROM users WHERE role='admin'"): notify(a["id"], "A dispute needs review", "/admin/disputes")

@app.post("/api/payments/<int:pid>/pay")
@auth("renter")
def pay(pid):
    if not DEMO: raise Bad("No payment gateway is connected", 503)
    p = one("SELECT * FROM payments WHERE id=?", pid)
    if not p: raise Bad("Not found", 404)
    r = get_request(p["request_id"]); a = latest(r["id"])
    if not (a and a["provider_at"] and a["renter_at"]): raise Bad("Both parties must accept the agreement before payment")
    if p["due"] == "after_completion" and r["status"] != "Completed": raise Bad("The remaining balance is due after the work is finished")
    if p["status"] != "Due": raise Bad("This payment is not due")
    if p["due"] == "before_start":
        if r["status"] != "Payment Pending": raise Bad("This payment is not due")
        if busy(r["machine_id"], r["start"], r["end"], r["id"]): raise Bad("The machine is not available on these dates")
    update("payments", pid, {"status": "Paid", "ref": "DEMO-" + secrets.token_hex(5).upper(), "method": str(body().get("method") or "Demo")[:40], "paid_at": datetime.now().isoformat(timespec="seconds")})
    tell(r, "A demo payment was recorded")
    if p["due"] == "before_start": event(r, "Confirmed", "Demo payment recorded")
    return {}

@app.get("/api/payments")
@auth("provider", "renter")
def payments():
    return q("SELECT p.*,r.status request_status,m.name machine FROM payments p JOIN requests r ON r.id=p.request_id JOIN machines m ON m.id=r.machine_id WHERE ? IN(r.renter_id,r.provider_id) ORDER BY p.id DESC", g.user["id"])
@app.get("/api/agreements")
@auth("provider", "renter")
def agreements():
    return q("""SELECT a.request_id,a.version,a.provider_at,a.renter_at,m.name machine,r.status FROM agreements a JOIN requests r ON r.id=a.request_id
      JOIN machines m ON m.id=r.machine_id WHERE ? IN(r.renter_id,r.provider_id) AND a.version=(SELECT MAX(version) FROM agreements x WHERE x.request_id=r.id) ORDER BY a.id DESC""", g.user["id"])

@app.get("/api/agreements/<int:rid>/pdf")
@auth()
def agreement_pdf(rid):
    get_request(rid); a = latest(rid)
    if not a: raise Bad("No agreement yet", 404)
    t = json.loads(a["terms"])
    def co(c): return [("Company", c["name"]), ("Address", f"{c['address']}, {c['district']}"), ("Contact", f"{c['contact']}, {c['phone']}"), ("Registration / Trade licence", f"{c['reg_no'] or '-'} / {c['license_no'] or '-'}"), ("Verification", c["status"])]
    money = [("Agreement type", "Fixed rent" if t["rent_type"] == "fixed" else "Profit share"), ("Payment method", t["payment_method"])]
    if t["rent_type"] == "fixed": money += [("Rental charge", pdf.bdt(t["total"])), ("Advance before start", pdf.bdt(t["advance"])), ("Remaining after work", pdf.bdt(t["remaining"]))]
    else: money += [("Provider share", f"{t['share_pct']}%"), ("Calculation method", t["profit_method"]), ("Payment date", t["payment_date"]), ("Advance", pdf.bdt(t["advance"])), ("Reporting", t["reporting"])]
    doc = pdf.build("Machine Rental Agreement", f"Request #{rid}, version {a['version']}. Demonstration document; not legal advice.", [
        ("Provider", co(t["provider"])), ("Renter", co(t["renter"])),
        ("Rental", [("Machine", t["machine"]), ("Machine ID", t["machine_id"]), ("Period", f"{t['start']} to {t['end']} ({t['days']} days)"), ("Usage", "At provider's factory" if t["mode"] == "onsite" else "At renter's factory"), ("Location", t["location"])]),
        ("Payment", money),
        ("Responsibilities and conditions", [("Transportation", t["transport"]), ("Operator", t["operator"]), ("Maintenance", t["maintenance"]), ("Damage", t["damage"]), ("Return", t["return"]), ("Cancellation", t["cancellation"]), ("Additional", t["additional"])]),
        ("Acceptance", [("Provider accepted", a["provider_at"] or "Not yet"), ("Renter accepted", a["renter_at"] or "Not yet")])])
    return send_file(doc, mimetype="application/pdf", as_attachment=True, download_name=f"MAKRON-agreement-{rid}-v{a['version']}.pdf")
@app.get("/api/receipts/<int:pid>/pdf")
@auth()
def receipt(pid):
    p = one("SELECT * FROM payments WHERE id=? AND status='Paid'", pid)
    if not p: raise Bad("Not found", 404)
    r = get_request(p["request_id"])
    doc = pdf.build("DEMO PAYMENT RECEIPT", "DEMO PAYMENT - No real money was charged.", [("Payment", [
        ("Transaction reference", p["ref"]), ("Amount", pdf.bdt(p["amount"])), ("Type", p["kind"].replace("_", " ")), ("Method", p["method"] + " (simulated)"),
        ("Date", p["paid_at"]), ("Request", f"#{r['id']}"), ("Payer", company_of(r["renter_id"])["name"]), ("Payee", company_of(r["provider_id"])["name"])])])
    return send_file(doc, mimetype="application/pdf", as_attachment=True, download_name=f"MAKRON-receipt-{p['ref']}.pdf")

@app.get("/api/notifications")
@auth()
def notifications(): return q("SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 100", g.user["id"])
@app.post("/api/notifications/read")
@auth()
def read():
    i = body().get("id")
    run("UPDATE notifications SET read=1 WHERE user_id=?" + (" AND id=?" if i else ""), g.user["id"], *([i] if i else [])); return {}
@app.get("/api/reviews")
@auth()
def my_reviews(): return q("SELECT v.*,c.name author_name,m.name machine FROM reviews v JOIN companies c ON c.user_id=v.author JOIN machines m ON m.id=v.machine_id WHERE ? IN(v.target,v.author) ORDER BY v.id DESC", g.user["id"])

# ---------- analytics ----------
def clip_days(rows, a, b):
    seen = set()
    for r in rows:
        x, y = max(rules.d(r["start"]), a), min(rules.d(r["end"]), b)
        while x <= y: seen.add((r["machine_id"], x)); x += timedelta(days=1)
    return seen
@app.get("/api/analytics")
@auth("provider")
def analytics():
    b = rules.d(iso(request.args.get("to") or date.today().isoformat()))
    a = rules.d(iso(request.args.get("from") or (b - timedelta(days=89)).isoformat()))
    if a > b or (b - a).days > 1100: raise Bad("Choose a valid date range")
    uid = g.user["id"]
    ms = q("SELECT m.id,m.name,m.active FROM machines m JOIN companies c ON c.id=m.company_id WHERE c.user_id=?", uid)
    booked = clip_days(q("SELECT machine_id,start,end FROM requests WHERE provider_id=? AND status IN('Confirmed','Active','Completed')", uid), a, b)
    blocked = clip_days(q("SELECT x.machine_id,x.start,x.end FROM blocks x JOIN machines m ON m.id=x.machine_id JOIN companies c ON c.id=m.company_id WHERE c.user_id=?", uid), a, b) - booked
    span = (b - a).days + 1; total = span * len(ms); avail = total - len(blocked)
    paid = q("SELECT p.amount,substr(p.paid_at,1,7) month FROM payments p JOIN requests r ON r.id=p.request_id WHERE r.provider_id=? AND p.status='Paid' AND substr(p.paid_at,1,10) BETWEEN ? AND ?", uid, a.isoformat(), b.isoformat())
    months = {}
    for p in paid: months[p["month"]] = months.get(p["month"], 0) + p["amount"]
    today = date.today().isoformat()
    rented = {r["machine_id"] for r in q("SELECT machine_id FROM requests WHERE provider_id=? AND status='Active'", uid)}
    return {"from": a.isoformat(), "to": b.isoformat(), "machines": len(ms), "rented": len(rented),
            "available": sum(1 for m in ms if m["active"] and not busy(m["id"], today, today)),
            "booked_hours": len(booked) * 8, "idle_hours": (avail - len(booked)) * 8, "utilization": round(100 * len(booked) / avail, 1) if avail else 0,
            "earnings": sum(p["amount"] for p in paid), "monthly": [{"label": k, "value": v} for k, v in sorted(months.items())],
            "maintenance": one("SELECT COALESCE(SUM(x.cost),0) s FROM maintenance x JOIN machines m ON m.id=x.machine_id JOIN companies c ON c.id=m.company_id WHERE c.user_id=? AND x.date BETWEEN ? AND ?", uid, a.isoformat(), b.isoformat())["s"],
            "per_machine": [{"label": m["name"], "value": round(100 * (n := sum(1 for k in booked if k[0] == m["id"])) / max(span - sum(1 for k in blocked if k[0] == m["id"]), 1), 1)} for m in ms]}
@app.get("/api/impact")
def impact():
    def n(sql): return one(sql)["n"]
    done = q("SELECT start,end,total,renter_id,rent_type FROM requests WHERE status='Completed'")
    today = date.today(); a = today - timedelta(days=89)
    booked = clip_days(q("SELECT machine_id,start,end FROM requests WHERE status IN('Confirmed','Active','Completed')"), a, today)
    machines_n = n("SELECT COUNT(*) n FROM machines WHERE status='approved'")
    return {"factories": n("SELECT COUNT(*) n FROM companies c JOIN users u ON u.id=c.user_id WHERE u.role='provider'"),
            "verified": n("SELECT COUNT(*) n FROM companies WHERE status='Verified'"), "machines": machines_n, "completed": len(done),
            "businesses": len({r["renter_id"] for r in done}), "hours": sum(rules.days(r["start"], r["end"]) for r in done) * 8,
            "value": sum(r["total"] for r in done), "utilized": round(100 * len(booked) / (machines_n * 90), 1) if machines_n else 0}
@app.get("/api/public")
def public():
    return {"featured": sorted((shape(m) for m in listed()), key=lambda m: -(m["rating"] or 0))[:6],
            "partners": q("SELECT name,industry,district,sample FROM companies c WHERE status='Verified' AND EXISTS(SELECT 1 FROM machines m WHERE m.company_id=c.id) LIMIT 8"),
            "testimonials": q("SELECT v.body,v.rating,c.name,c.sample FROM reviews v JOIN companies c ON c.user_id=v.author JOIN users u ON u.id=v.author WHERE u.role='renter' AND v.hidden=0 AND v.rating>=4 AND v.body!='' ORDER BY v.id DESC LIMIT 3"),
            "impact": impact()}

# ---------- admin ----------
@app.get("/api/admin")
@auth("admin")
def admin():
    return {"stats": impact(),
            "users": q("SELECT u.id,u.email,u.name,u.role,u.suspended,c.name company FROM users u LEFT JOIN companies c ON c.user_id=u.id ORDER BY u.id"),
            "companies": [{**c, "documents": docs_of(c["user_id"]), "checklist": checklist(c), "required": required_docs(c),
                           "history": q("SELECT status,note,actor,at FROM verification_events WHERE company_id=? ORDER BY id DESC", c["id"])}
                          for c in q("SELECT c.*,u.role FROM companies c JOIN users u ON u.id=c.user_id ORDER BY CASE c.status WHEN 'Pending' THEN 0 WHEN 'Under Review' THEN 1 ELSE 2 END, c.id")],
            "machines": q("SELECT m.id,m.name,m.industry,m.status,c.name provider,c.status verification FROM machines m JOIN companies c ON c.id=m.company_id ORDER BY m.status='pending' DESC,m.id DESC"),
            "categories": q("SELECT * FROM categories ORDER BY industry,id"),
            "requests": q(LIST + "ORDER BY r.id DESC"),
            "agreements": q("SELECT request_id,version,provider_at,renter_at FROM agreements ORDER BY id DESC"),
            "payments": q("SELECT * FROM payments ORDER BY id DESC"),
            "reviews": q("SELECT v.id,v.rating,v.body,v.at,v.hidden,v.hidden_reason,v.machine_id,m.name machine,c.name author_name,u.role author_role FROM reviews v JOIN companies c ON c.user_id=v.author JOIN users u ON u.id=v.author JOIN machines m ON m.id=v.machine_id ORDER BY v.id DESC"),
            "ratings": q(SELECT + "WHERE EXISTS(SELECT 1 FROM reviews v WHERE v.machine_id=m.id AND v.target=c.user_id AND v.hidden=0) ORDER BY rating, review_count DESC"),
            "chat": {"engine": "ai" if bot.ai_enabled() else "rules", "total": one("SELECT COUNT(*) n FROM chat_logs")["n"],
                     "outcomes": q("SELECT outcome label, COUNT(*) value FROM chat_logs GROUP BY outcome ORDER BY value DESC"),
                     "sectors": q("SELECT industry label, COUNT(*) value FROM chat_logs WHERE industry!='' GROUP BY industry ORDER BY value DESC"),
                     "recent": q("SELECT query,lang,engine,outcome,industry,category,results,at FROM chat_logs ORDER BY id DESC LIMIT 50")},
            "disputes": q("SELECT d.*,c.name author_name FROM disputes d JOIN companies c ON c.user_id=d.author ORDER BY d.status='Resolved',d.id DESC"),
            "settings": {"cancellation_policy": setting("cancellation_policy"), "require_approval": setting("require_approval", "0"), "contact_email": setting("contact_email")}}
@app.post("/api/admin")
@auth("admin")
def admin_action():
    b = body(); act = b.get("action"); i = b.get("id")
    if act == "suspend": run("UPDATE users SET suspended=1-suspended WHERE id=? AND role!='admin'", i)
    elif act == "company":
        c = one("SELECT * FROM companies WHERE id=?", i); s = b.get("status"); note = str(b.get("note") or "").strip()[:1000]; checks = ""
        if not c: raise Bad("Not found", 404)
        if s == "Under Review":
            if c["status"] != "Pending": raise Bad("Only a pending request can be taken under review")
        elif s == "Verified":
            if c["status"] != "Under Review": raise Bad("Start the review before approving")
            done = b.get("checks") if isinstance(b.get("checks"), list) else []
            if any(k not in done for k in checklist(c)): raise Bad("Confirm every item on the checklist before approving")
            if missing_docs(c, ("Accepted",)): raise Bad("Accept each required document before approving: " + ", ".join(missing_docs(c, ("Accepted",))))
            checks = ",".join(checklist(c))
        elif s == "Rejected":
            if c["status"] not in ("Pending", "Under Review", "Verified"): raise Bad("This company has no request to reject")
            if not note: raise Bad("Give a reason so the company can correct it")
        else: raise Bad("Invalid value")
        update("companies", i, {"status": s, "review_note": note, "reviewed_at": datetime.now().isoformat(timespec="seconds")})
        history(i, s, note, checks); notify(c["user_id"], "Your company verification status changed", "/profile")
    elif act == "document":
        f = one("SELECT * FROM files WHERE id=? AND kind='doc'", i); s = b.get("status"); note = str(b.get("note") or "").strip()[:500]
        if not f or s not in ("Accepted", "Rejected"): raise Bad("Invalid value")
        if s == "Rejected" and not note: raise Bad("Give a reason so the company can correct it")
        c = company_of(f["owner"])
        if c["status"] != "Under Review": raise Bad("Start the review before deciding on documents")
        update("files", i, {"review": s, "note": note}); notify(f["owner"], "A verification document was reviewed", "/profile")
    elif act == "machine":
        if b.get("status") not in ("approved", "rejected"): raise Bad("Invalid value")
        update("machines", i, {"status": b["status"]}); m = one(SELECT + "WHERE m.id=?", i); notify(m["provider_id"], "Your machine listing status changed", f"/machines/{i}")
    elif act == "add_category":
        need(b, "industry", "name")
        if b["industry"] not in INDUSTRIES: raise Bad("Choose a valid industry")
        run("INSERT OR IGNORE INTO categories(industry,name) VALUES(?,?)", b["industry"], b["name"][:60])
    elif act == "delete_category":
        c = one("SELECT * FROM categories WHERE id=?", i)
        if c and one("SELECT 1 FROM machines WHERE industry=? AND category=?", c["industry"], c["name"]): raise Bad("This category is used by a listing")
        run("DELETE FROM categories WHERE id=?", i)
    elif act == "delete_review": run("DELETE FROM reviews WHERE id=?", i)
    elif act in ("hide_review", "restore_review"):
        v = one("SELECT * FROM reviews WHERE id=?", i); reason = str(b.get("reason") or "").strip()[:500]
        if not v: raise Bad("Not found", 404)
        if act == "hide_review" and not reason: raise Bad("Give a reason for hiding the review")
        update("reviews", i, {"hidden": 1 if act == "hide_review" else 0, "hidden_reason": reason if act == "hide_review" else ""})
        notify(v["author"], "An administrator changed the visibility of your review", "/dash/reviews")
    elif act == "dispute":
        d_ = one("SELECT * FROM disputes WHERE id=?", i); need(b, "status", "resolution")
        if not d_ or b["status"] not in ("Under Review", "Resolved", "Rejected") or b.get("refund", "Not decided") not in ("Not decided", "No refund", "Refund pending", "Refunded (demo)"): raise Bad("Invalid value")
        update("disputes", i, {"status": b["status"], "resolution": b["resolution"][:1000], "refund": b.get("refund", "Not decided")})
        r = one("SELECT * FROM requests WHERE id=?", d_["request_id"])
        if b.get("cancel_booking") and r["status"] in ("Confirmed", "Active"):
            run("UPDATE payments SET status='Void' WHERE request_id=? AND status!='Paid'", r["id"]); event(r, "Cancelled", "Cancelled by administrator")
        for uid in (r["renter_id"], r["provider_id"]): notify(uid, "A dispute was updated", f"/requests/{r['id']}")
    elif act == "settings":
        for k in ("cancellation_policy", "require_approval", "contact_email"):
            if k in b: run("INSERT OR REPLACE INTO settings VALUES(?,?)", k, str(b[k])[:2000])
    else: raise Bad("Unknown action")
    return {}

# ---------- web ----------
@app.get("/", defaults={"path": "index.html"})
@app.get("/<path:path>")
def web(path):
    if path.startswith("api/"): raise Bad("Not found", 404)
    return send_from_directory(DIST, path if os.path.isfile(os.path.join(DIST, path)) else "index.html")
