# Design

## Context

`client/src/routes/_public/invitation/index.tsx` and `client/src/routes/_public/project/index.tsx` have no loader. They read the secret with `useFragmentSecret`, load with `useQuery` and return `null` while a request is pending. The response page asks for the project through `useProjectPage` once the invitation answers 404 and then renders `<Navigate to="/project">`.

The organizer area gets its skeletons from the router: a loader, a `pendingComponent` and `defaultPendingMs` and `defaultPendingMinMs` in `client/src/router.ts`. `client/src/lib/pageClock.ts` holds the time of the press. Two facts about the router in its installed version decide this design:

- On the first page of a visit the router renders nothing, not even the frame of the parent route, until the loaders finish or the skeleton is due. With a loader the header would be missing for the first second.
- The fragment is no part of the identity of a route match. A change of the fragment alone runs no loader and shows no `pendingComponent`.

## Goals / Non-Goals

**Goals:** one wait that serves the first link, a later link in the same tab and a moved gathering, with the existing parts for skeletons.

**Non-Goals:** the window before the app has started, the sign-in pages, a change to the loading of the organizer area, new texts, a change to the error page, to the page of an invalid link or to the warning about the last state.

## Decisions

### The page keeps its own wait instead of a loader

Neither route gets a loader. A hook in `client/src/participation/` takes whether the page still waits and says whether the main area is empty, shows the skeleton or shows the result. It counts 1 second from the start of the wait and keeps a skeleton for 500 milliseconds, also before a failure. Data that are there when the page opens skip the wait. The first wait counts from `timeOfPress()` of `pageClock.ts`, a later one from the change of the fragment. The values of 1 second and 500 milliseconds have one home each in the code, so export the existing constants instead of repeating them.

The alternative was a loader for the first link beside a hook for a later one. It hides the header in the first second, needs special care so that a redirect keeps the shortest time of a skeleton, and still needs the hook. Reloading the document on a change of the fragment was rejected, because it would cancel a save that still runs.

### One component instance per secret

The component of the route reads the secret and renders the page with `key={secret}`. So the page of the first link leaves at once, each link has its own wait, and a late answer fills only the cache entry of its own link. State that is keyed by the secret by hand today, such as `chosen` on the response page, can then lose that code. The tests in "switching links in one tab" stay and must pass. The error page of the first link stands in the error boundary of the route, outside the keyed page. The boundary resets when the router commits the new address, so a test on a browser history has to show that the notice leaves. The announcement of the first link is cleared when another secret opens, because both share one path. The wrapper that sets the key does that when the secret changes and not when the page opens, so that the announcement of a moved gathering survives the change of the page. A change of the fragment on the same path always starts the clock again. The router does not take it for a redirect, although the entry that the browser creates has the same index as the first page of a visit.

### The request for the project is part of the load of the response page

The query of the response page asks for the project itself when the invitation answers 404, and it leaves the answer in the cache under the key of the project page. So there is one pending state and one failure, and "Try again" on the error page runs both requests behind the notice. With two queries in the component, a retry that ends in 404 would take the notice away and begin a new wait.

The requirements "Arrival through the old link" and "Failed arrival through the old link" of `projects` stay valid, also the one about a refetch that fails over an unknown link. When the page already shows a gathering and the request for the project fails, the query still returns the 404. Otherwise the old gathering and its form would stay with a link that no longer opens them. The failure of the project then leads to the error page, without a second request.

### The response page finishes the wait before it leads to the project

When the project is known, the response page waits for the legal links within the same second and for the shortest time of its skeleton. Only then it navigates, and it renders what it showed before beside `<Navigate>` until the other page takes over. The code of the project page is a chunk of its own, so the response page also loads that chunk within its wait, for example with `router.loadRouteChunk`. The project page finds its data in the cache and shows at once, without a wait of its own. No clock has to pass from one page to the other, and the skeleton of the response page stands until the page of the project shows. The announcement of that skeleton passes to `/project`, so the region says "Everything is loaded." there. A page that already showed its content leads to the project without a skeleton and without an announcement.

### The project page waits for the legal links only within the second

The page waits while the project is missing, or while the legal links are pending and the second is not over. The legal links repeat up to three times, so they count as failed only once the query has given up. The page waits for them whether or not the member is in the line-up, because the name in the header comes from them too and one rule is simpler.

### Skeletons reuse the existing parts

Both skeletons use `PageSkeleton`, `Section`, `SkeletonLine` and the shadcn component `Skeleton`, so pulse, reduced motion, forced colours and the hiding from assistive technology come along. No shadcn component is missing. Place, title, day strip and the three answers occur on both pages, so they are shared parts in `client/src/participation/`. Bars take the text classes of the content they stand for. In a card of a project the answers use the same rule for narrow cards as `ResponseForm` with `inCard`.

`PageSkeleton` moves the focus to the main area unless the router has not resolved a page yet. Here the router has resolved the page before the skeleton appears, so `PageSkeleton` needs a way to leave the focus alone for these two pages.

### The secret stays where it is

The issue speaks of the body of a request. The client sends the secret in the header `Authorization`, as [personal links](../../../../docs/arc42/08-cross-cutting-concepts.md#personal-links) says, and that stays. The secret remains part of the query keys and becomes a React key. Both live only in the memory of the page.

## Effects on the architecture documentation

- Section 8, `docs/arc42/08-cross-cutting-concepts.md`, the passage about loaders and the clock of a page: the two pages behind a link keep the same times without a loader, with the two reasons named above, the rejected loader and the rule for a moved gathering.
- No other section changes. The term Skeleton in the glossary already fits.

None of the decisions needs a record, because section 8 holds the loading of pages and no existing record changes.

## Risks / Trade-offs

- Two places now hold a wait, the router and the hook → They share the constants and `PageSkeleton`, and the tests check the same times on both.
- The cards below the first card of the project move when the answer arrives → Accepted, because the client cannot know the number of gatherings.
- Tests that render with a memory history set the fragment on `window.location` → The secret keeps coming from `useFragmentSecret`, so they keep working.
