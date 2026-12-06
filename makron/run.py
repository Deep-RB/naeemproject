import os, sys
from server import db, photos, seed
from server.app import app

if __name__ == "__main__":
    if "--reset" in sys.argv or not os.path.exists(os.path.join(db.DATA, "makron.db")) or not db.connect().execute("SELECT 1 FROM users").fetchone():
        seed.main()
    photos.attach(db.connect())
    host, port = os.environ.get("HOST", "127.0.0.1"), int(os.environ.get("PORT", "5000"))
    print(f"MAKRON running at http://{host}:{port}")
    app.run(host=host, port=port, threaded=True)
