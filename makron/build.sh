#!/bin/sh
# Rebuild the front end (needs Node: npm install). A prebuilt copy is already in web/dist.
set -e; cd "$(dirname "$0")"
ESBUILD="${ESBUILD:-npx esbuild}"
mkdir -p web/dist && cp -r web/public/* web/dist/
python3 -c "import json;d=dict(l.rstrip('\n').split('|',1) for l in open('web/src/bn.txt',encoding='utf-8') if '|' in l);open('web/src/i18n.ts','w',encoding='utf-8').write('export const BN: Record<string, string> = '+json.dumps(d,ensure_ascii=False)+';\n')"
$ESBUILD web/src/main.tsx --bundle --minify --jsx=automatic --define:process.env.NODE_ENV='"production"' --outfile=web/dist/app.js
cp web/src/styles.css web/dist/app.css
