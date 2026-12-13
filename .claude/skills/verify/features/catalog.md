# Catalog

The design-system catalogue at `/catalog`: every primitive in `apps/mobile/src/ui` in its states. It exists only in development builds, or in an export built with `EXPO_PUBLIC_CATALOG=1`, and only with a session (signed out, the router would otherwise open it in place of sign-in).

- Web: `EXPO_PUBLIC_CATALOG=1 verify.sh up web`, then `verify.sh flow apps/mobile/e2e/web/catalog.mjs web`. It signs in `prueba`, opens `/catalog`, asserts every section heading, an avatar with presence, a StatTile and `ver todo`, switches the segmented control to `sitios`, shows and waits out the toast, and opens and closes the sheet.
- Proof: `catalog-1..6.png` (top to bottom), `catalog-toast.png`, `catalog-sheet.png`.
- Contrast is not checked here: `apps/mobile/test/design-tokens.test.mjs` checks every token pairing for WCAG AA.
