# Machine photographs

One photograph per machine type, named after the machine in lower case with hyphens (for example `cnc-turning-lathe.jpg`). Listings point to these files through `IMAGES` in `web/src/demo/extra.ts`, and providers can pick them in Add Equipment.

Every file is recorded in `credits.csv`: source page, photographer, licence, and whether it shows the exact model or a similar machine. The machine page shows the credit under the photo, read from that file.

- Commons photos are under the licences listed there (mostly CC BY-SA). Keep the credit with the photo if you reuse it.
- Files marked NOT VERIFIED were supplied by the project owner without a source. Replace them, or record their source and licence, before any public use.
- Photos show the same type of machine, not necessarily the exact model in the listing.

To add or replace a photo: put a JPG or PNG here (about 640 px wide is enough), add a row to `credits.csv`, then run `npm run build`. The one-file `MAKRON.html` embeds the pictures, so it must be rebuilt.
