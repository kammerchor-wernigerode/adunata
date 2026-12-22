# Design

## Context

See the proposal for the reasons. The header and the browser tab share the hook `useShownName`, which returns the name of the ensemble or that of the product. The binary embeds the built client and serves each file with the type of its extension. The Content Security Policy admits pictures only from Adunata itself.

## Goals / Non-Goals

**Goals:**

- Marks that stay sharp at every size and need no request to another origin.

**Non-Goals:**

- A logo that an operator can set. The marks are separate files, so a setting can replace them later.
- The wordmark with its fermata inside the client. Its arc is too fine for the size of the header.

## Decisions

### Header sets text and no picture

The header keeps its text and shows the product name in small letters through CSS. Text follows the text size of the browser, the colour scheme and the typeface without a further file. The document and the browser tab keep "Adunata". A picture of the wordmark was rejected, because it would need a text alternative, a colour per scheme and a size of its own.

The hook tells whether the name is that of the product. The header does not compare the name with "Adunata", because an ensemble may bear that name and keeps its capital.

### Letters as outlines

The pictures hold the letters of Literata at the weight 600 as outlines, because a picture in a README cannot load a font. The SIL Open Font License allows this use of the letters and asks no notice for it.

### Three files for the icon

The client ships an SVG for current browsers, an ICO of 32 px for programs that ask for `/favicon.ico` and a PNG of 180 px for the home screen. The PNG fills its square, because the phone rounds the corners. A web app manifest was rejected, because Adunata is no installable app.

### Places in the architecture documentation

[Cross-cutting concepts, user interface](../../../../docs/arc42/08-cross-cutting-concepts.md#user-interface) gets a row for the name of the product and its icon. No decision needs a record, because this section holds their subject.

## Risks / Trade-offs

- [Many products use a white "a" on a dark square] → The icon only marks the tab. The wordmark carries what is particular to Adunata.
- [An operator changes the primary colour and the icon keeps its own] → The icon belongs to the product. A setting for marks would cover both.
