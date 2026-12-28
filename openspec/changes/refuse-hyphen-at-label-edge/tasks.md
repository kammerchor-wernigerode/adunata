# Tasks

## 1. Hyphen at the edge of a label

- [ ] 1.1 Add `ada@bücher-.example`, `ada@-bücher.example` and `ada@example.bücher-` to the refused addresses in `client/src/routes/_public/sign-in/sign-in.integration.test.tsx`, each with a name that says where the hyphen stands. Verify that the three cases fail without the fix.
- [ ] 1.2 Refuse a hyphen at the edge of a label of the typed domain in `isDomain` in `client/src/routes/_public/sign-in/-components/RequestSignIn.tsx`, as the design describes. Verify that the cases of 1.1 pass.
- [ ] 1.3 Use `ädä@bücher-laden.example` in the test "sends an address with letters outside ASCII without the white space around it", so that it also covers a hyphen inside a label. Verify that this test and the test that sends `ada@bücher.example` pass.
