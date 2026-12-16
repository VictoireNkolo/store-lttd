# assets

Files read by the server at run time (not served as public files).

- `fonts/Anton-Regular.ttf` and `fonts/Montserrat-Black.woff` (latin subset, weight 900): the title and price fonts of the
  charter (`graphic_charter/03_Typographies/`), licence SIL Open Font License. Used only by the generated share card
  (`GET /partage/produit/<slug>`), because an image is not styled by the CSS of the site. Satori reads TTF, OTF and WOFF, not WOFF2.
- `share-card/logo-blanc.png`: copy of `graphic_charter/01_Logos/LTDD_logo_blanc.png`.

The deployment must include this folder (the share card reads it from `process.cwd()/assets`).
