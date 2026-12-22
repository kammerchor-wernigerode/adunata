# Tasks

## 1. Icon

- [x] 1.1 Add `favicon.svg`, `favicon.ico` and `apple-touch-icon.png` to `client/public/` and link them in `client/index.html`. Verify that `pnpm run build` copies them into `client/dist`
- [x] 1.2 Test in `server/src/client.rs` that the server answers each icon that the entry page links with a picture. Verify that the test fails without the files

## 2. Header

- [x] 2.1 Let `useShownName` tell the name of the product from that of an ensemble and set the former in small letters in `RootLayout`. Verify with assertions in `layout.integration.test.tsx` that the name of an ensemble keeps its capitals
- [x] 2.2 Add the row to the section on the user interface in `docs/arc42/08-cross-cutting-concepts.md`. Verify that `python3 dev/markdown_links.py` prints nothing

## 3. Documentation

- [x] 3.1 Add the wordmark for light and dark pages to `docs/images/` and open `README.md` and `docs/arc42/README.md` with it. Verify both files as rendered pages in both colour schemes

## 4. Verification

- [ ] 4.1 Look at sign-in page and header in light and dark. Run `factory/checks.sh` and verify that it passes
