"""Bundle the whole demo into one HTML file that opens with a double-click."""
import base64, os, subprocess, shlex
os.chdir(os.path.dirname(os.path.abspath(__file__)) + "/..")
js = subprocess.check_output(shlex.split(os.environ.get("ESBUILD", "npx esbuild")) + ["web/src/oneclick.ts", "--bundle", "--minify", "--jsx=automatic", "--charset=utf8", '--define:process.env.NODE_ENV="production"']).decode()
def uri(n, path=None):
    mime = {"png": "image/png", "webp": "image/webp", "mp4": "video/mp4"}[n.rsplit(".", 1)[1]]
    return f'"{n}":"data:{mime};base64,{base64.b64encode(open(path or "web/public/" + n, "rb").read()).decode()}"'
# HERO_LITE may point to a smaller encode of the hero video to keep the file light.
names = ["logo-nav-light.png", "logo-nav-dark.png", "logo-full-light.png", "logo-full-dark.png", "media/logo-hero.png"] + [f"media/{x}.webp" for x in ("dog", "dual", "cnc", "rover", "gantry", "fleet")]
logos = ",".join([uri(n) for n in names] + [uri("media/hero.mp4", os.environ.get("HERO_LITE"))])
css = open("web/src/styles.css", encoding="utf-8").read()
html = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MAKRON</title><meta name="theme-color" content="#F8F3E8"><link rel="stylesheet" href="https://db.onlinewebfonts.com/c/5ac3fe7c6abd2f62067f266d89671492?family=HelveticaNowDisplay-Medium"><link rel="stylesheet" href="https://db.onlinewebfonts.com/c/1aa3377e489837a26d019bba501e779d?family=HelveticaNowDisplayW01-Rg"><style>{css}</style></head><body><div id="root"></div>
<script>window.MAKRON_ASSETS={{{logos}}}</script><script>{js.replace("</script", "<\\/script")}</script></body></html>'''
open("MAKRON.html", "w", encoding="utf-8").write(html); print(len(html) // 1024, "KB")
