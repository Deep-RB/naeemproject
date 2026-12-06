import os, sqlite3
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.environ.get("MAKRON_DATA", os.path.join(ROOT, "data"))
UPLOADS = os.path.join(DATA, "uploads")

SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, phone TEXT, name TEXT, password TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN('provider','renter','admin')), contact_verified INTEGER DEFAULT 0, suspended INTEGER DEFAULT 0,
 code TEXT, reset_token TEXT, reset_expires TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS companies(id INTEGER PRIMARY KEY, user_id INTEGER UNIQUE REFERENCES users(id), name TEXT, industry TEXT, subcategory TEXT,
 address TEXT, division TEXT, district TEXT, city TEXT, contact TEXT, phone TEXT, email TEXT, reg_no TEXT, license_no TEXT, description TEXT,
 logo_id INTEGER, requirements TEXT DEFAULT '{}', status TEXT DEFAULT 'Unverified', sample INTEGER DEFAULT 0,
 caab_applicable TEXT DEFAULT '', caab_no TEXT DEFAULT '', review_note TEXT DEFAULT '', submitted_at TEXT, reviewed_at TEXT);
CREATE TABLE IF NOT EXISTS categories(id INTEGER PRIMARY KEY, industry TEXT, name TEXT, UNIQUE(industry,name));
CREATE TABLE IF NOT EXISTS files(id INTEGER PRIMARY KEY, owner INTEGER, kind TEXT, original TEXT, stored TEXT, mime TEXT,
 doc_type TEXT DEFAULT '', review TEXT DEFAULT 'Pending', note TEXT DEFAULT '', at TEXT);
CREATE TABLE IF NOT EXISTS verification_events(id INTEGER PRIMARY KEY, company_id INTEGER REFERENCES companies(id), status TEXT, note TEXT, actor TEXT, checks TEXT DEFAULT '', at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS chat_logs(id INTEGER PRIMARY KEY, query TEXT, lang TEXT, engine TEXT, outcome TEXT, industry TEXT, category TEXT, results INTEGER, at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS machines(id INTEGER PRIMARY KEY, company_id INTEGER REFERENCES companies(id), name TEXT, industry TEXT, category TEXT,
 brand TEXT, model TEXT, year INTEGER, purchase_date TEXT, price INTEGER, salvage INTEGER, life_years REAL, description TEXT, function TEXT,
 capacity REAL, capacity_unit TEXT, condition TEXT, last_service TEXT, min_days INTEGER, max_days INTEGER, requirements TEXT, power TEXT,
 operator TEXT, safety TEXT, inspection TEXT, mode TEXT, rent_type TEXT, hourly INTEGER, daily INTEGER, monthly INTEGER,
 share_pct REAL, profit_method TEXT, payment_date TEXT, profit_advance INTEGER DEFAULT 0, reporting TEXT,
 agreement_duration TEXT, t_operator TEXT, t_transport TEXT, t_maintenance TEXT, t_damage TEXT, t_return TEXT,
 photos TEXT DEFAULT '[]', status TEXT DEFAULT 'approved', active INTEGER DEFAULT 1, created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS maintenance(id INTEGER PRIMARY KEY, machine_id INTEGER, date TEXT, description TEXT, cost INTEGER);
CREATE TABLE IF NOT EXISTS blocks(id INTEGER PRIMARY KEY, machine_id INTEGER, start TEXT, end TEXT, reason TEXT);
CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY, machine_id INTEGER, renter_id INTEGER, provider_id INTEGER, start TEXT, end TEXT,
 mode TEXT, rent_type TEXT, unit TEXT, units INTEGER, total INTEGER, advance INTEGER DEFAULT 0, usage TEXT, location TEXT, notes TEXT,
 status TEXT, proposal TEXT, profit INTEGER, created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, request_id INTEGER, status TEXT, note TEXT, actor TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, request_id INTEGER, sender INTEGER, body TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS agreements(id INTEGER PRIMARY KEY, request_id INTEGER, version INTEGER, terms TEXT, provider_at TEXT, renter_at TEXT,
 created TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(request_id,version));
CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY, request_id INTEGER, kind TEXT, amount INTEGER, due TEXT,
 status TEXT DEFAULT 'Due', ref TEXT UNIQUE, method TEXT, paid_at TEXT);
CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY, user_id INTEGER, text TEXT, link TEXT, read INTEGER DEFAULT 0, at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY, request_id INTEGER, author INTEGER, target INTEGER, machine_id INTEGER, rating INTEGER,
 quality INTEGER, reliability INTEGER, communication INTEGER, timeliness INTEGER, body TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP,
 updated TEXT, hidden INTEGER DEFAULT 0, hidden_reason TEXT DEFAULT '', UNIQUE(request_id,author));
CREATE TABLE IF NOT EXISTS disputes(id INTEGER PRIMARY KEY, request_id INTEGER, author INTEGER, category TEXT, details TEXT, evidence_id INTEGER,
 status TEXT DEFAULT 'Open', resolution TEXT, refund TEXT DEFAULT 'Not decided', at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS saved(user_id INTEGER, machine_id INTEGER, PRIMARY KEY(user_id,machine_id));
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
"""

def connect():
    os.makedirs(UPLOADS, exist_ok=True)
    c = sqlite3.connect(os.path.join(DATA, "makron.db"), timeout=15, isolation_level=None)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA foreign_keys=ON")
    return c

# Columns added after the first release. An existing database is upgraded in place; no data is removed.
ADDED = {"companies": ["caab_applicable TEXT DEFAULT ''", "caab_no TEXT DEFAULT ''", "review_note TEXT DEFAULT ''", "submitted_at TEXT", "reviewed_at TEXT"],
         "files": ["doc_type TEXT DEFAULT ''", "review TEXT DEFAULT 'Pending'", "note TEXT DEFAULT ''", "at TEXT"],
         "reviews": ["updated TEXT", "hidden INTEGER DEFAULT 0", "hidden_reason TEXT DEFAULT ''"]}
CONSTRUCTION = ["Concrete Mixing", "Earthmoving", "Lifting", "Compaction"]

def init():
    c = connect(); c.executescript(SCHEMA)
    for table, columns in ADDED.items():
        have = {r["name"] for r in c.execute(f"PRAGMA table_info({table})")}
        for col in columns:
            if col.split()[0] not in have: c.execute(f"ALTER TABLE {table} ADD COLUMN {col}")
    if c.execute("SELECT 1 FROM categories").fetchone() and not c.execute("SELECT 1 FROM categories WHERE industry='Construction'").fetchone():
        for n in CONSTRUCTION: c.execute("INSERT INTO categories(industry,name) VALUES('Construction',?)", (n,))
    c.close()
