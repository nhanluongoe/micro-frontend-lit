# micro-frontend-lit

A small example of a micro-frontend architecture. A plain TypeScript **shell** owns the page, the URL, the sign-in state and the shopping cart. It loads independently built **micro-apps** at runtime. Each micro-app is a custom element, built with Lit and React, with Lit and Angular, or with Vue, and the shell only knows it through a JSON manifest.

The demo is a small shop with a product list, a product details page, a cart, a checkout and a profile page.

## The parts

| Folder | What it is | Dev port |
| --- | --- | --- |
| `shell/` | Host page: routing, navigation, sign-in state, cart, mounting | 5174 |
| `product-list/` | Micro-app for `/products` | 5175 |
| `product-details/` | Micro-app for `/products/:productId` | 5176 |
| `shopping-cart/` | Micro-app for `/cart`, built with Vue | 5177 |
| `order-checkout/` | Micro-app for `/checkout`, built with Angular | 5178 |
| `my-profile/` | Micro-app for `/profile` | 5173 |
| `packages/micro-app-loader/` | Fetches a manifest, imports the module, creates the element | |
| `packages/micro-app-contract/` | Shared types and constants, plus validation of manifests, navigation requests and cart requests | |
| `packages/vite-plugin-micro-app-manifest/` | Vite plugin that serves and builds each app's `micro-app-manifest.json` | |
| `scripts/develop.mjs` | Starts all six dev servers together | |

Each folder has its own `package.json` and lockfile. There is no npm workspace: shared packages are linked with `file:` dependencies.

### Where Lit, Vue and Angular fit

In `product-list`, `product-details` and `my-profile`, Lit provides the custom element around the micro-app: its shadow root, its reactive properties and its lifecycle. The user interface inside that element is **React**, mounted into the shadow root. The shell uses neither.

`shopping-cart` uses neither Lit nor React. Vue can define a custom element itself, with `defineCustomElement`, so one Vue component is the whole micro-app.

`order-checkout` uses Lit in the same way, with an **Angular** component mounted into the shadow root. It does not use `@angular/elements`, because that package gives the custom element itself a shadow root on every mount. The element already has one from Lit, and an element can only have one.

The shell depends only on the custom element, so it treats all of them the same way.

## What the page shows

The shell draws its own architecture around the shop. Colour means ownership: everything blue is the shell, and each micro-app takes the colour of its framework.

- **Route map.** The navigation is one slot per route, with arrows along the path from browsing to ordering. A slot is a dashed outline until its micro-app is first loaded. Then it shows the framework, and whether the app is mounted or kept in memory.
- **Frame.** The mounted micro-app sits in a coloured frame joined to its slot. The frame gives the framework's icon, then the app's name, version, framework and address.
- **How it got here.** The real time taken by each step from URL to element. A return visit shows the network steps as "Kept", because the shell reuses the element.
- **Messages.** Every event a micro-app sends, with the shell's answer, and every property the shell sets. The newest is first, and the last 30 are kept.
- **What this app gets.** The current `shellContext` and `appData`, and which requests the manifest allows.

Turn off **Architecture view** to see only the shop.

| File in `shell/src/` | What it does |
| --- | --- |
| `route-map.ts` | Draws the slots and their states |
| `shell-inspector.ts` | Draws the timings, messages and permissions |
| `activation-trace.ts` | Records when each step starts and ends |

## How a micro-app gets on the page

```mermaid
sequenceDiagram
    participant S as Shell
    participant L as micro-app-loader
    participant M as Micro-app server
    S->>S: Match the URL to a route
    S->>L: loadMicroApp(manifestUrl)
    L->>M: Fetch the manifest
    L->>L: Validate the manifest
    L->>S: validateManifest (id and appData check)
    L->>M: Import the JavaScript module
    M-->>L: Module calls customElements.define()
    L-->>S: Manifest and new element
    S->>S: Set shellContext and appData, then attach
```

1. **Match.** `matchMicroAppRoute` finds the route for the current URL. Micro-apps load only when their route is first visited.
2. **Fetch and validate.** The loader fetches the manifest with `cache: 'no-store'` and checks its shape. The shell then checks that the manifest `id` equals the route's `appId`. Both checks happen before any of the micro-app's code runs.
3. **Import.** Asset paths are resolved against the manifest's final URL, and only `http:` and `https:` are accepted. The loader waits up to 5 seconds for the element to be registered.
4. **Mount.** The shell sets the element's properties first and attaches it second, so the first render has its data.
5. **Reuse.** The shell keeps one element per app. Leaving a route detaches the element, and returning attaches the same one. The React, Vue or Angular tree is unmounted and rebuilt each time, so component state is lost.

The loader reports steps 2 and 3 through its `onStage` option, which is where the timings on the page come from.

If a load fails, the shell shows an error card in place of the app, and marks the step that failed. A failed load is not cached, so "Try again" or visiting the route again retries it. If the user navigates away during a load, the late result is not mounted.

### The manifest

Each micro-app describes itself in `src/micro-app-manifest.ts`. The Vite plugin turns that into `micro-app-manifest.json` in two forms:

- **In development**, the dev server answers `/micro-app-manifest.json` with asset paths that point at source files, such as `./src/development.ts`.
- **In a build**, the file is written to `dist/` with paths to the built files.

The plugin validates the manifest when Vite starts, so a mistake stops the dev server or build. This is the built manifest for `product-details`:

```json
{
  "manifestVersion": 1,
  "id": "product-details",
  "version": "0.1.0",
  "element": "product-details",
  "builtWith": ["Lit", "React"],
  "shellContract": { "name": "commerce-shell", "version": 1 },
  "assets": { "javascript": "./main.js", "styles": ["./main.css"] },
  "capabilities": {
    "consumes": ["appData", "auth"],
    "requests": ["navigation", "cartItemAdd"]
  }
}
```

These capabilities are enforced:

- `appData` in `consumes` is required if the route supplies data.
- `navigation` in `requests` is required to change the URL.
- `cartItemAdd` in `requests` is required to add items to the cart.
- `cartItemUpdate` in `requests` is required to change or remove items in the cart.
- `cartClear` in `requests` is required to empty the cart.

`identity` and `auth` are descriptive only. The shell gives the full context to every micro-app, whatever its manifest says.

`builtWith` is also descriptive, and optional. The shell shows it, and picks the app's colour and icon from it. React, Vue and Angular have both. Anything else gets a neutral colour and no icon.

### Styles

Each element around a React app loads its own stylesheet through a `<link>` in its shadow root, then mounts React once the stylesheet has loaded. The URL is resolved from the module (`import.meta.url`), so it points at the micro-app's server and not the shell's. The loader also resolves `assets.styles` from the manifest, but nothing uses the result.

The Vue and Angular apps have no stylesheet file, so their manifests list none. Their CSS is compiled into the JavaScript, and the framework adds it to the shadow root.

A shadow root keeps the shell's rules out, but CSS custom properties are inherited through it. The shell uses this to share a few design tokens, defined in `shell/src/styles.css`:

| Token | Use |
| --- | --- |
| `--shell-font-sans`, `--shell-font-mono` | Typefaces |
| `--shell-ink`, `--shell-ink-muted` | Text |
| `--shell-line` | Borders |
| `--shell-danger` | Errors |
| `--shell-radius` | Corners |

Each micro-app reads the ones it needs in its `:host` rule, with a fallback for running without the shell. Its accent colours are its own.

## Routing

Routes are defined in `shell/src/micro-app-routes.ts`:

| Path | Micro-app | Link in the route map |
| --- | --- | --- |
| `/products` | `product-list` | Yes |
| `/products/:productId` | `product-details` | No |
| `/cart` | `shopping-cart` | Yes |
| `/checkout` | `order-checkout` | No |
| `/profile` | `my-profile` | Yes |

- `/` redirects to `/products` when that route is configured.
- Static segments win over parameters, so `/products/featured` would beat `/products/:productId`.
- Invalid, duplicate and ambiguous routes throw an error when the shell starts.
- `navigationLabel` makes the route a link. `mapLabel` names a route without one, and `inPurchaseFlow` draws the arrows between steps.
- Opening the current URL again adds no history entry.
- A route can pass data to its micro-app with `createAppData`. The product details route uses it to pass `{ productId }`. The micro-app receives this as `appData` and validates it, because it comes from outside.

## Shared sign-in state

The shell owns the sign-in state and passes it to micro-apps as a property called `shellContext`:

```ts
{
  contractVersion: 1,
  identity: { user: { id, name, email } }, // user is null when signed out
  auth: { status: 'authenticated' },       // or 'anonymous'
  permissions: [],
}
```

The "Signed in" switch changes between a hard-coded user, Jane Doe, and signed out. On each change the shell assigns a new `shellContext` object to every loaded element. Lit sees the new object and the micro-app passes it on to React.

This is a demonstration, not real authentication. There is no login, token or server, and `permissions` is always empty.

## Navigation requests

Micro-apps never change the URL themselves. They ask the shell by dispatching an event:

```ts
this.dispatchEvent(createMicroAppNavigationRequestEvent('/products/headphones-001'));
```

The event is named `micro-app-navigation-requested`. It bubbles and is `composed`, so it can leave the shadow root. The shell accepts it only if:

- the micro-app is the one currently shown,
- its manifest requests the `navigation` capability, and
- the destination is a path inside the shell. `https://…` and `//…` are rejected.

If the shell refuses, it calls `preventDefault()`, so `dispatchEvent` returns `false`.

## Shared cart

The shell owns the cart. Micro-apps ask for changes with events, and the shell answers with new data:

```mermaid
sequenceDiagram
    participant P as product-details (React)
    participant S as Shell
    participant C as shopping-cart (Vue)
    participant O as order-checkout (Angular)
    P->>S: cart-item-add-requested { productId, quantity }
    S->>S: Check app and capability, validate, update cart and header count
    Note over S,C: The user opens /cart
    S->>C: appData = { cart: snapshot }
    C->>S: cart-item-update-requested { productId, quantity }
    S->>C: appData = { cart: new snapshot }
    Note over S,O: The user opens /checkout
    S->>O: appData = { cart: snapshot }
    O->>S: cart-clear-requested, once the order is placed
    S->>O: appData = { cart: empty snapshot }
```

- **Requests.** Create them with `createCartItemAddRequestEvent`, `createCartItemUpdateRequestEvent` and `createCartClearRequestEvent`. Every event also carries a `contractVersion`. An add is relative. An update sets the new total, and `0` removes the item.
- **Checks.** They match navigation: the app must be the one shown and must declare the capability. If the shell refuses, `dispatchEvent` returns `false` and the app shows an error.
- **Snapshots.** A snapshot holds product IDs and quantities, and is frozen. When the cart changes, the shell calls the active route's `createAppData` again and assigns the result. The cart app keeps no copy of the quantities.
- **Limits.** An item can have a quantity of up to 99. An add that goes over is rejected, not reduced.
- **Sign-in.** The shell rejects adds while the user is signed out, and Product Details disables its button to match. Items already in the cart can still be changed or removed. The checkout app hides its form until the user signs in, and forgets what was typed when they sign out.
- **Orders.** They belong to the checkout app, not the shell. This is a demonstration: placing an order only clears the cart. There is no payment or server, and the order is not saved.
- **Lifetime.** The cart is kept in memory. It survives navigation and signing out, and resets on refresh.

The cart's types, events and validation are in `@micro-frontend-lit/micro-app-contract/commerce`. This is separate from the main contract and has its own version, so a shell without a cart does not depend on it.

## Running it locally

**Prerequisite:** a Node version that satisfies the locked `jsdom` and Angular: 22.22.3 or later in 22.x, 24.15 or later in 24.x, or 26 and up.

**1. Install.** Run this from the repository root. The two packages in the list need their own install: without it, the shell's type check fails and the micro-apps cannot start or build. `micro-app-contract` has no dependencies, so it is not in the list.

```sh
for dir in packages/micro-app-loader packages/vite-plugin-micro-app-manifest \
  shell product-list product-details shopping-cart order-checkout my-profile; do
  (cd "$dir" && npm ci)
done
```

**2. Check the manifest URLs.** `shell/.env.development` already points at the local dev servers. To use other addresses, set the same variables in `shell/.env.local`.

A route whose variable is empty is left out. With none set, the shell reports "No micro-app routes were configured."

**3. Start everything** and open <http://127.0.0.1:5174>:

```sh
npm run dev
```

If one server stops, the script stops the others. Ports are fixed, so a port already in use is an error.

To work on one micro-app without the shell, run `npm run dev` in its folder. Its `index.html` supplies sample data in place of the shell.

### Tests and builds

Run `npm test` or `npm run build` inside a folder. There is no root command for either. The build also runs the type check.

Vite writes the manifest URLs into the shell **at build time**, so set them before `npm run build`. `shell/.env.example` lists them. To deploy, the shell's host must return `index.html` for unknown paths, and each micro-app's host must allow cross-origin requests from the shell.

## Adding a micro-app

This example adds a `promo-list` app at `/promotions`.

1. **Copy** `product-list/` to a new folder, without `node_modules` and `dist`. Rename the package, classes and files.
2. **Name the element.** Set `MICRO_APP_ID` and `MICRO_APP_ELEMENT` in `src/micro-app-manifest.ts`. The element name must contain a hyphen, so `promo-list` works and `promotions` does not. Also update the tag in `index.html` and the `HTMLElementTagNameMap` entry.
3. **Declare capabilities** in the same file: `appData` if the route passes data, `navigation` if the app changes the URL. Set `builtWith` to the libraries it uses.
4. **Pick a free port** in `vite.config.ts`, such as 5179. Keep the `cors` entry for the shell.
5. **Register the route** in `shell/src/micro-app-routes.ts`. `appId` must equal the manifest `id`:

   ```ts
   createOptionalRoute(environment.VITE_PROMOTIONS_MANIFEST_URL, {
     appId: 'promo-list',
     path: '/promotions',
     navigationLabel: 'Promotions',
   }),
   ```

6. **Declare the variable** in `MicroAppEnvironment` (same file) and in `shell/src/vite-env.d.ts`, then set it in `shell/.env.local`.
7. **Add the app** to the `services` list in `scripts/develop.mjs`.
8. **Install and test** with `npm ci` and `npm test` in the new folder. Update the copied tests to match the new app.

To show sign-in state, copy `my-profile` instead. `product-list` does not pass `shellContext` on to React.

For a Vue micro-app, copy `shopping-cart` instead, and for an Angular one, `order-checkout`. Both use TypeScript 6. `vue-tsc` 3.4 and Angular 22 do not support the TypeScript 7 used by the other folders.

## Current state

### Checked on 26 December 2026

These checks ran on macOS with Node 24.16.

| Check | Result |
| --- | --- |
| Tests | All 119 pass across the eight folders that have tests |
| Type checks | All pass |
| In a browser, with the six dev servers | Adding to the cart, changing a quantity, placing an order, the profile page, sign-out, a refused request, an unknown path and a stopped micro-app server worked |
| Built apps, on separate local ports | Adding to the cart, changing and removing items, the 99 limit, opening checkout, the back button and reload worked |
| Layout | Looked at in widths of 390, 1024, 1280 and 1440 pixels |

An earlier check, before the cart was added, ran on Linux with Node 22.24. It covered adding `promo-list` with the steps above.

### Not tested

- **The contract package on its own.** It has no tests. The loader's tests cover its manifest validation, and the shell's tests cover its cart validation. The shell's and micro-apps' tests use its navigation events.
- **The apps together.** The shell's tests replace the loader with a mock, and no automated test runs the shell with real micro-apps.
- **`scripts/develop.mjs`** has no automated tests, and it was not tried on Windows.
- **A real deployment.** The builds were only served locally.

### Known limits

- Product data is hard-coded, and duplicated in `product-list`, `product-details`, `shopping-cart` and `order-checkout`.
- The shell does not know the products, so it cannot check that a product exists or is in stock. The cart app shows an unknown product by its ID, without a price, and the checkout app will not order it.
- If nothing listens for a cart event, `dispatchEvent` still returns `true`. An app in a shell without cart support would report success.
- Every micro-app bundles its own framework. Each Lit and React `main.js` is about 280 to 330 KB before compression, the Angular one is about 320 KB, and the Vue one is about 105 KB.
- Micro-apps run in the same page as the shell, with full access to it. The capability checks catch mistakes but are not a security boundary.
