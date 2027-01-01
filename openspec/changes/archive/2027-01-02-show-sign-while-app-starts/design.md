# Design

## Context

- `client/index.html` holds an empty `#root`. `client/src/main.tsx` renders `LocalizationProvider`, which renders nothing until both catalogs are there and `CatalogUnavailable` when one fails.
- The router publishes no match before the first page or a page skeleton is ready. The only page skeleton is `GatheringSkeleton`. Every page, skeleton and error page stands in `PageFrame`, and `NotFound` renders none until the session is known. The frame alone is no sign of a page, because `/invitation` and `/project` have no loader. They show their header above an empty main area for up to 1 second and then a skeleton, as "Wait of a page behind a link" asks for. Every page, error page and page for an invalid link shows `PageTitle`, and every page skeleton stands in `PageSkeleton`. So the first mount of one of the two is the moment when the first page or its skeleton appears.
- The `Content-Security-Policy` of the entry page admits no inline script and no style attribute. Attributes of an SVG such as `stroke` are no style attribute and pass.
- In `client/src/index.css` a rule in the layer `base` sets `animation: none !important` on every element under reduced motion.
- `SidebarHeader` has a least height of 2.75rem, so a name of one line moves nothing there today. In a header whose row wraps, for example at 390 px with the text at 200 %, the empty name has a row without height, and the page moves when the name arrives.

## Goals / Non-Goals

**Goals:**

- One element shows the sign from the entry page to the first page.
- The styles alone decide when it appears, so a slow script does not delay it.

**Non-Goals:**

- No change to the clock of a page, to `defaultPendingMs` or to the pending component of a route.
- No notice for a script that fails to load or for a device that is offline.
- No skeleton for the name or for the links of the footer.

## Decisions

### The sign stands beside the root element

`client/index.html` holds the sign next to `#root`, as a fixed layer over the whole window in the colour of the page. React never touches it, so its first render neither replaces the sign nor starts the spinner again. The alternative was a sign inside `#root` and a component that takes over with the same look. It needs two copies and has to carry the angle of the turn and the time across.

The sign holds a copy of the icon of the shadcn component `spinner` (`Loader2Icon` of `lucide-react`) with `aria-hidden="true"`, the classes `size-8 animate-spin text-muted-foreground` and the two lines. Tailwind reads the classes in `index.html`. The lines are `sr-only` and visible under reduced motion, where the icon is hidden. The license of the icon already ships with the client, because `lucide-react` is in the bundle.

The outer element carries `role="status"` and is there from the start. Its one child, which holds icon, lines and background, is hidden with `visibility` until the sign appears. A change of the content of an existing region is what a screen reader announces.

### An animation of the style sheet delays the sign

An animation with a delay of 1 second changes `visibility` from hidden to visible in one step at the end of that delay. It starts once the style sheet applies, which is as close to the load of the document as the styles can get. It needs no script. `client/index.html` links the style sheet in its head, in place of the import in `client/src/main.tsx`. So the sign has its styles before the script runs, in development as well as in the built client. The rule for reduced motion would remove it and show the lines at once, so the child gets its own rule there that keeps this one animation. The change is a step and not a motion, so `Motion` still holds. That rule has to win over `animation: none !important` in the layer `base`. An important rule of an earlier layer beats one of a later layer and one without a layer, so it belongs into `base` with a more specific selector.

### The first page title or skeleton ends the sign

A function in `client/src/lib/` removes the sign. `PageTitle`, `PageSkeleton` and `CatalogUnavailable` call it in a layout effect. While the sign is still hidden, it removes it at once, before the paint. Afterwards it removes it once the delaying animation has finished, 500 milliseconds after the sign appeared. So the style sheet alone holds both times. The function does nothing when the sign is gone, for example on later pages and in tests without the entry page. No state of React is needed.

The pages behind a personal link show their header from the start of the app, before their title or skeleton. So `client/src/routes/_public/route.tsx` also removes the sign, but only while the sign is still hidden. Otherwise the spinner would cover a header that already shows. A spinner that has appeared stays until the title or the skeleton, so no empty main area follows it. Hiding the page until the first second is over was rejected, because it takes away the header that these pages have to show.

A script that runs just when the sign is due delays its first frame, while the clock of the animation goes on. So the client listens for the start of the animation, which the browser reports with that frame, and sets the animation back to the end of its delay. The 500 milliseconds then count from the first frame that shows the sign. That frame can also come after the end of the animation. The animation therefore fills in both directions, because the browser lists a finished animation only while it still has an effect, and the client can only set back a listed one.

Until then the page stands complete below the opaque layer, and its focus already works. The alternative was to hold back the answers or the render. It would touch the clock of the page, which the issue leaves as it is. The price is that a skeleton which is ready behind the sign may be visible for less than 500 milliseconds. `Shortest time of a skeleton` says so.

### The name keeps one line

`EnsembleName` gets a least height of one line of its own text. This covers sidebar and headers, because all of them use it. `useShownName` stays as it is.

### Documentation

Section 8 of `docs/arc42/` gets the sign of the start in the table of "User interface" and the exception for texts before a catalog in "Localization". Section 4 says that no building block holds a text outside a catalog and gets the same exception. No decision needs a record, because section 8 holds the subject of each and none changes an existing record.

## Risks / Trade-offs

- [The sign stays forever when the script fails to load] → The window is blank in that case today. The issue asks for no notice.
- [The layer covers the page for up to 500 milliseconds after it is ready] → The shortest time of the sign asks for it, as for every other spinner.
