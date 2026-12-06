"""Machine photographs kept inside the project (server/photos/<machine-name>.jpg).

Run `python3 -m server.photos` to crop and compress the pictures in that folder (needs Pillow),
then restart the website. Pictures are linked to the matching demo machine; others keep the illustration.
"""
import os, re, shutil, uuid
from datetime import datetime
from . import db

FOLDER = os.path.join(os.path.dirname(__file__), "photos")
EXT = (".jpg", ".jpeg", ".png")

def slug(name): return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")

def found():
    """slug -> path. A .jpg wins over other formats of the same name."""
    if not os.path.isdir(FOLDER): return {}
    names = sorted(os.listdir(FOLDER), key=lambda n: n.lower().endswith(".jpg"))
    return {os.path.splitext(n)[0].lower(): os.path.join(FOLDER, n) for n in names if n.lower().endswith(EXT)}

def attach(c):
    """Link each picture to its demo machine once. Never replaces photos a provider uploaded."""
    pictures, done = found(), []
    if not pictures: return done
    rows = c.execute("SELECT m.id, m.name, m.photos, u.id owner FROM machines m JOIN companies co ON co.id=m.company_id "
                     "JOIN users u ON u.id=co.user_id WHERE u.email LIKE '%@makron.demo'").fetchall()
    for m in rows:
        key = slug(m["name"]); path = pictures.get(key)
        if not path or (m["photos"] or "[]") != "[]": continue
        original = os.path.basename(path)
        # A provider who removed the picture keeps it removed
        if c.execute("SELECT 1 FROM files WHERE owner=? AND doc_type='stock' AND original=?", (m["owner"], original)).fetchone(): continue
        png = path.lower().endswith(".png")
        stored = uuid.uuid4().hex + (".png" if png else ".jpg")
        os.makedirs(db.UPLOADS, exist_ok=True); shutil.copyfile(path, os.path.join(db.UPLOADS, stored))
        fid = c.execute("INSERT INTO files(owner,kind,original,stored,mime,doc_type,at) VALUES(?,?,?,?,?,?,?)",
                        (m["owner"], "photo", original, stored, "image/png" if png else "image/jpeg", "stock", datetime.now().isoformat(timespec="seconds"))).lastrowid
        c.execute("UPDATE machines SET photos=? WHERE id=?", (f"[{fid}]", m["id"])); done.append(m["name"])
    return done

def optimize():
    """Centre-crop to 16:9, shrink to at most 960x540 and save as a compressed JPEG."""
    from PIL import Image, ImageOps
    for key, path in found().items():
        im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
        w = min(960, im.width, im.height * 16 // 9)
        out = os.path.join(FOLDER, key + ".jpg")
        ImageOps.fit(im, (w, w * 9 // 16), Image.LANCZOS).save(out, "JPEG", quality=78, optimize=True, progressive=True)
        if os.path.abspath(path) != os.path.abspath(out): os.remove(path)
        print(f"{key}.jpg  {w}x{w * 9 // 16}  {os.path.getsize(out) // 1024} KB" + ("  (small source, may look soft)" if w < 640 else ""))

if __name__ == "__main__":
    try: optimize()
    except ImportError: print("Pillow is not installed, so pictures are used as they are.")
