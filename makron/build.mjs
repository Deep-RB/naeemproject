// Builds the MAKRON frontend prototype. Everything runs in the browser; there is no server.
//
//   node build.mjs           web/dist/ (static site), MAKRON.html (one file, opens with a double-click)
//                            and, in this repository, the same file as ../site/index.html
//   node build.mjs --serve   rebuilds web/dist on every change and serves it at http://127.0.0.1:8000
//
// Set HERO_LITE to a smaller encode of the hero video to keep MAKRON.html light.
import * as esbuild from "esbuild";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const web = join(root, "web");
const dist = join(web, "dist");
const serve = process.argv.includes("--serve");

// Bangla interface text: bn.txt holds "English|Bangla" lines; the English text is the key.
function writeI18n() {
  const lines = readFileSync(join(web, "src", "bn.txt"), "utf8").split("\n").filter(l => l.includes("|"));
  const map = {};
  for (const l of lines) { const i = l.indexOf("|"); map[l.slice(0, i)] = l.slice(i + 1); }
  const out = "export const BN: Record<string, string> = " + JSON.stringify(map) + ";\n", file = join(web, "src", "i18n.ts");
  let old = ""; try { old = readFileSync(file, "utf8"); } catch { }
  if (old !== out) writeFileSync(file, out);
}

const common = { bundle: true, jsx: "automatic", charset: "utf8", loader: { ".csv": "text" }, define: { "process.env.NODE_ENV": '"production"' }, logLevel: "warning" };

async function buildDist() {
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });
  cpSync(join(web, "public"), dist, { recursive: true });
  cpSync(join(web, "src", "styles.css"), join(dist, "app.css"));
  await esbuild.build({ ...common, entryPoints: [join(web, "src", "main.tsx")], outfile: join(dist, "app.js"), minify: true });
}

const MIME = { png: "image/png", webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", mp4: "video/mp4" };
const dataUri = (name, path = join(web, "public", name)) => `data:${MIME[name.split(".").pop().toLowerCase()]};base64,${readFileSync(path).toString("base64")}`;

async function buildSingle() {
  const { outputFiles } = await esbuild.build({ ...common, entryPoints: [join(web, "src", "main.tsx")], write: false, minify: true });
  const js = outputFiles[0].text;
  const equipment = readdirSync(join(web, "public", "images", "equipment")).filter(n => /\.(jpe?g|png|webp)$/i.test(n)).map(n => "images/equipment/" + n);
  const names = ["logo-nav-light.png", "logo-nav-dark.png", "logo-full-light.png", "logo-full-dark.png", "media/logo-hero.png", ...["dog", "dual", "cnc", "rover", "gantry", "fleet"].map(x => `media/${x}.webp`), ...equipment];
  const assets = Object.fromEntries(names.map(n => [n, dataUri(n)]));
  assets["media/hero.mp4"] = dataUri("media/hero.mp4", process.env.HERO_LITE || undefined);
  const css = readFileSync(join(web, "src", "styles.css"), "utf8");
  const fonts = readFileSync(join(web, "public", "index.html"), "utf8").match(/<link rel="stylesheet" href="https:[^>]+>/g).join("");
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MAKRON — Frontend Prototype</title><meta name="theme-color" content="#F8F3E8">${fonts}<style>${css}</style></head><body><div id="root"></div>
<script>window.MAKRON_ASSETS=${JSON.stringify(assets)}</script><script>${js.replace(/<\/script/g, "<\\/script")}</script></body></html>`;
  writeFileSync(join(root, "MAKRON.html"), html);
  // The repository also keeps a copy at site/index.html, outside this folder, so the whole app can be opened or hosted as one page.
  const site = join(root, "..", "site");
  if (existsSync(site)) writeFileSync(join(site, "index.html"), html);
  return html.length;
}

writeI18n();
if (serve) {
  await buildDist();
  const ctx = await esbuild.context({ ...common, entryPoints: [join(web, "src", "main.tsx")], outfile: join(dist, "app.js"), sourcemap: true,
    plugins: [{ name: "css", setup(b) { b.onEnd(() => { writeI18n(); cpSync(join(web, "src", "styles.css"), join(dist, "app.css")); }); } }] });
  await ctx.watch();
  const { hosts, port } = await ctx.serve({ servedir: dist, host: "127.0.0.1", port: 8000 });
  console.log(`MAKRON prototype at http://${hosts[0]}:${port}`);
} else {
  await buildDist();
  const size = await buildSingle();
  console.log(`web/dist built; MAKRON.html ${Math.round(size / 1024)} KB`);
}
