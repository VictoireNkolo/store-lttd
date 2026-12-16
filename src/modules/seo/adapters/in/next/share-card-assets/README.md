# share-card-assets

Files of the generated share card (`GET /partage/produit/<slug>`), read with `new URL("./...", import.meta.url)` so that
Next traces them into the build.

- `Anton-Regular.ttf` and `Montserrat-Black.woff` (latin subset, weight 900): the title and price fonts of the charter
  (`graphic_charter/03_Typographies/`), licence SIL Open Font License. An image is not styled by the CSS of the site, so the
  card needs the files. Satori reads TTF, OTF and WOFF, not WOFF2.
- `logo-blanc.png`: copy of `graphic_charter/01_Logos/LTDD_logo_blanc.png`.
