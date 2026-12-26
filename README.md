# micro-frontend-lit

A small example of a micro-frontend architecture. A plain TypeScript **shell** owns the page, the URL, the sign-in state and the shopping cart. It loads independently built **micro-apps** at runtime. Each micro-app is a custom element, built with Lit and React, with Lit and Angular, or with Vue, and the shell only knows it through a JSON manifest.

The demo is a small shop with a product list, a product details page, a cart, a checkout and a profile page.

To try it, with [a recent Node](#running-it-locally):

```sh
npm run setup
npm run dev
```

Then open <http://127.0.0.1:5174>. The page explains itself as you use it: it draws which app is mounted, how it got there, and every message between it and the shell.

This README has four main parts:

1. [Architecture](#architecture): the pieces, and then how each one works.
2. [State](#state): what the shell and the micro-apps each own, and how long it lasts.
3. [Actions](#actions): what each side can make happen, and when the shell refuses.
4. [Communication](#communication): how data travels between the shell and a micro-app, and from one micro-app to another.

After those come [Running it locally](#running-it-locally), [Adding a micro-app](#adding-a-micro-app) and [Current state](#current-state).

## Reading the code

Read these in order. Each step needs only the ones before it.

| | File | What it shows |
| --- | --- | --- |
| 1 | `shell/src/micro-app-routes.ts` | Which micro-app belongs to which URL, and what data it gets |
| 2 | `shell/src/shell-application.ts` | The whole shell. `supplyData()` is the only way in to a micro-app, and `handleRequest()` the only way out |
| 3 | `shell/src/request-handlers.ts` | Everything a micro-app can ask for, and the shell's rules |
| 4 | `packages/micro-app-loader/src/micro-app-loader.ts` | From a manifest's address to an element: fetch, check, import, create |
| 5 | `packages/micro-app-contract/src/` | What both sides agree on: `manifest.ts`, `context.ts`, `navigation.ts` and `commerce.ts` |
| 6 | `product-details/src/product-details.element.tsx` | A micro-app from its own side, with properties coming in and events going out |
| 7 | `shopping-cart/src/shopping-cart.vue` and `order-checkout/src/order-checkout.element.ts` | The same job in Vue and in Angular |
| 8 | `product-details/manifest.json` and `packages/vite-plugin-micro-app-manifest/src/` | What a micro-app says about itself, and how that is published |

You can skip `shell/src/architecture-view/`. It draws the route map and the explanations on the page. The shell reports each step to it and never reads anything back.

## Architecture

### High level

```mermaid
flowchart LR
    Shell["Shell<br/>URL, sign-in, cart"]
    subgraph Apps["Micro-apps, one on the page at a time"]
        List["product-list<br/>Lit and React"]
        Details["product-details<br/>Lit and React"]
        Cart["shopping-cart<br/>Vue"]
        Checkout["order-checkout<br/>Lit and Angular"]
        Profile["my-profile<br/>Lit and React"]
    end
    Shell -->|"sets properties"| Apps
    Apps -->|"send request events"| Shell
```

Three rules hold everywhere:

- **The shell owns whatever is shared.** Micro-apps receive the sign-in state and the cart, and ask the shell to change the cart or the URL.
- **The shell depends only on the manifest and the custom element.** It uses none of the frameworks, so it treats every micro-app the same way.
- **Micro-apps never talk to each other.** Everything goes through the shell.

#### The parts

| Folder | What it is | Dev port |
| --- | --- | --- |
| `shell/` | Host page: routing, navigation, sign-in state, cart, mounting | 5174 |
| `product-list/` | Micro-app for `/products` | 5175 |
| `product-details/` | Micro-app for `/products/:productId` | 5176 |
| `shopping-cart/` | Micro-app for `/cart`, built with Vue | 5177 |
| `order-checkout/` | Micro-app for `/checkout`, built with Angular | 5178 |
| `my-profile/` | Micro-app for `/profile` | 5173 |
| `packages/micro-app-loader/` | Fetches a manifest, imports the module, creates the element | |
| `packages/micro-app-contract/` | Shared types and event names, plus the checks on manifests and requests | |
| `packages/vite-plugin-micro-app-manifest/` | Vite plugin that turns a project into a micro-app: publishes its manifest, and sets up its dev server and build | |
| `scripts/` | Starts all six dev servers together, and runs an npm command in every folder | |

Each folder has its own `package.json` and lockfile. There is no npm workspace: shared packages are linked with `file:` dependencies.

#### Where Lit, Vue and Angular fit

In `product-list`, `product-details` and `my-profile`, Lit provides the custom element around the micro-app: its shadow root, its reactive properties and its lifecycle. The user interface inside that element is **React**, mounted into the shadow root.

`shopping-cart` uses neither Lit nor React. Vue can define a custom element itself, with `defineCustomElement`, so one Vue component is the whole micro-app.

`order-checkout` uses Lit in the same way as the React apps, with an **Angular** component mounted into the shadow root. It does not use `@angular/elements`, because that package gives the custom element itself a shadow root on every mount. The element already has one from Lit, and an element can only have one.

### Low level

#### Routes

Routes are defined in `shell/src/micro-app-routes.ts`:

| Path | Micro-app | Link in the route map |
| --- | --- | --- |
| `/products` | `product-list` | Yes |
| `/products/:productId` | `product-details` | No |
| `/cart` | `shopping-cart` | Yes |
| `/checkout` | `order-checkout` | No |
| `/profile` | `my-profile` | Yes |

- `/` redirects to `/products`.
- The first route that matches wins, so list a fixed path such as `/products/featured` before `/products/:productId`.
- `label` names the route, and `inNavigation` makes that name a link. `inPurchaseFlow` draws the arrows between steps.
- `createAppData` builds the data that a route passes to its micro-app. See [Shell to micro-app](#shell-to-micro-app).
- A route is left out when the address of its manifest is not set.

#### The manifest

Each micro-app describes itself in a `manifest.json` in its own folder. This is `product-details/manifest.json`:

```json
{
  "contractVersion": 1,
  "id": "product-details",
  "version": "0.1.0",
  "element": "product-details",
  "entry": "./main.js",
  "requests": ["micro-app-navigation-requested", "cart-item-add-requested"],
  "builtWith": ["Lit", "React"]
}
```

- `contractVersion` is the version of the [shared contract](#the-shared-contract) the app was written for. The loader refuses any it does not know.
- `id` must equal the `appId` of the app's route.
- `version` is the app's own version. The shell only displays it.
- `element` is the custom element that the module registers. Its name must contain a hyphen. Here it is always the same as the `id`.
- `entry` is the module to import, relative to the published manifest.
- `requests` lists the events the app may send. The shell [refuses any others](#how-the-shell-handles-a-request).
- `builtWith` is for display. The shell picks the app's colour and icon from it. React, Vue and Angular have both. Anything else gets a neutral colour and no icon.

The Vite plugin publishes this file as `micro-app-manifest.json`, which is the address the shell fetches:

- **In a build**, it is written to `dist/` unchanged, beside the module it names.
- **In development**, the dev server answers with the same manifest, except that `entry` points at the source, `./src/main.ts`.

The plugin checks the manifest when Vite starts, so a mistake stops the dev server or build. It also gives every micro-app the same server and build settings: a fixed port, access for the shell's origin, and one JavaScript file with a fixed name.

#### How a micro-app gets on the page

```mermaid
sequenceDiagram
    participant S as Shell
    participant L as micro-app-loader
    participant M as Micro-app server
    S->>S: Match the URL to a route
    S->>L: loadMicroApp(route)
    L->>M: Fetch the manifest
    M-->>L: micro-app-manifest.json
    L->>L: Check the contract version, shape and ID
    L->>M: Import the module
    M-->>L: main.js, which calls customElements.define()
    L-->>S: Manifest and new element
    S->>S: Set shellContext and appData, then attach
```

1. **Match.** `matchMicroAppRoute` finds the route for the current URL. Micro-apps load only when their route is first visited.
2. **Fetch and check.** The loader fetches the manifest with `cache: 'no-store'`. It checks the contract version, the shape, and that the `id` equals the route's `appId`. All of this happens before any of the micro-app's code runs.
3. **Import.** The entry's address is resolved against the manifest's final URL. The module registers its element as it runs, so if the element is missing once the import is done, the load fails.
4. **Mount.** The shell sets the element's properties first and attaches it second, so the first render has its data.
5. **Reuse.** The shell keeps one element per app. Leaving a route detaches the element, and returning attaches the same one. The React, Vue or Angular tree inside it is unmounted and rebuilt each time.

The loader reports steps 2 and 3 through its `onStage` option, which is where the timings on the page come from.

If a load fails, the shell shows an error card in place of the app, and marks the step that failed. A failed load is not cached, so "Try again" or visiting the route again retries it. If the user navigates away during a load, the late result is not mounted.

#### Styles

Every micro-app keeps its CSS inside its JavaScript, so there is no stylesheet to load, wait for or find on another server. It ends up in the app's shadow root:

- The React apps import `main.css?inline` as text and give it to Lit, as `static styles`.
- Vue and Angular compile a component's styles and add them themselves.

A shadow root keeps the shell's rules out, but CSS custom properties are inherited through it. The shell uses this to share a few design tokens, defined in `shell/src/styles.css`:

| Token | Use |
| --- | --- |
| `--shell-font-sans`, `--shell-font-mono` | Typefaces |
| `--shell-ink`, `--shell-ink-muted` | Text |
| `--shell-line` | Borders |
| `--shell-danger` | Errors |
| `--shell-radius` | Corners |

Each micro-app reads the ones it needs in its `:host` rule, with a fallback for running without the shell. Its accent colours are its own.

#### Seeing the architecture on the page

The shell draws its own architecture around the shop. Colour means ownership: everything blue is the shell, and each micro-app takes the colour of its framework.

- **Route map.** The navigation is one slot per route, with arrows along the path from browsing to ordering. A slot is a dashed outline until its micro-app is first loaded. Then it shows the framework, and whether the app is mounted or kept in memory.
- **Frame.** The mounted micro-app sits in a coloured frame joined to its slot. The frame gives the framework's icon, then the app's name, version, framework and address.
- **How it got here.** The real time taken by each step from URL to element. A return visit shows the network steps as "Kept", because the shell reuses the element.
- **Messages.** Every event a micro-app sends, with the shell's answer, and every property the shell sets. The newest is first, and the last 30 are kept.
- **What this app gets.** The current `shellContext` and `appData`, and which requests the manifest allows.

Turn off **Architecture view** to see only the shop.

The code for this is in `shell/src/architecture-view/`:

| File | What it does |
| --- | --- |
| `architecture-view.ts` | The one entry point. The shell calls it at each step |
| `route-map.ts` | Draws the slots and their states |
| `shell-inspector.ts` | Draws the timings, messages and allowed requests |
| `activation-trace.ts` | Records when each step starts and ends |

The route map is also the shop's navigation. The rest is only explanation.

## State

Shared state has one owner, the shell. A micro-app receives it as data and keeps only the state of its own screen.

### State in the shell

| State | Where the shell keeps it | What micro-apps receive | How long it lasts |
| --- | --- | --- | --- |
| Current route | The browser's URL | `appData`, if the route has `createAppData` | As long as the URL |
| Sign-in | The "Signed in" switch | `shellContext` | Until refresh, which signs in again |
| Cart | `CartStore`, in `shell/src/cart-store.ts` | A snapshot in `appData`, on `/cart` and `/checkout` | Until refresh |
| Loaded micro-apps | One element per app, in `shell/src/shell-application.ts` | Nothing | Until refresh |

#### Sign-in

The switch changes between a hard-coded user, Jane Doe, and signed out. The shell turns it into a `shellContext` object:

```ts
{
  identity: { user: { id, name, email } }, // user is null when signed out
  auth: { status: 'authenticated' },       // or 'anonymous'
}
```

This is a demonstration, not real authentication. There is no login, token or server.

#### Cart

- **Contents.** The cart holds product IDs and quantities, and nothing else. Names and prices belong to the micro-apps.
- **Snapshots.** Micro-apps never get the cart itself. They get a frozen copy, and the shell makes a new one after each change.
- **Lifetime.** The cart is kept in memory. It survives navigation and signing out, and resets on refresh.

### State in a micro-app

- **Shared state is not copied.** A micro-app works out what to show from the properties it was given. The cart app keeps no copy of the quantities: it asks for a change, and draws the new snapshot when it arrives.
- **Local state belongs to the framework.** Each app uses its framework's own tools for it:

  | Micro-app | Local state | Kept in |
  | --- | --- | --- |
  | `product-details` | Whether the last "Add to cart" worked | React `useState` |
  | `shopping-cart` | The last update error | Vue `ref` |
  | `order-checkout` | The delivery form, the placed order and the last error | Angular form and signals |

- **Local state is lost on leaving the route.** The shell keeps the element, but the framework's tree inside it is rebuilt on return.
- **Orders belong to the checkout app**, not the shell. This is a demonstration: placing an order only clears the cart. There is no payment or server, and the order is not saved.
- **The checkout form depends on sign-in.** The app hides the form until the user signs in, and forgets what was typed when they sign out.

## Actions

A micro-app never changes shared state itself. It sends a **request**, and the shell accepts or refuses it. The shell sends no requests: it sets properties on the element, and attaches or detaches it.

### What a micro-app can ask for

| Action | Event | Created with | Sent by |
| --- | --- | --- | --- |
| Change the URL | `micro-app-navigation-requested` | `createMicroAppNavigationRequestEvent` | All except `my-profile` |
| Add items to the cart | `cart-item-add-requested` | `createCartItemAddRequestEvent` | `product-details` |
| Change or remove items in the cart | `cart-item-update-requested` | `createCartItemUpdateRequestEvent` | `shopping-cart` |
| Empty the cart | `cart-clear-requested` | `createCartClearRequestEvent` | `order-checkout` |

### How the shell handles a request

A micro-app creates the event and dispatches it from its own element:

```ts
const accepted = this.dispatchEvent(
  createCartItemAddRequestEvent({ productId: 'headphones-001', quantity: 1 }),
);
```

The shell then goes through the same steps for every request:

1. **Is the app active?** Only the micro-app currently shown may ask.
2. **Is it allowed?** Its manifest must list the event in `requests`.
3. **Is the request valid?** The shell checks the event's data, and applies the rules below.
4. **Answer.** If everything passes, the shell makes the change. If not, it calls `preventDefault()`, so `dispatchEvent` returns `false`, and the reason appears in the status line and under **Messages**.

Cart changes finish before `dispatchEvent` returns, so the element already has its new `appData` by then. This is why the checkout app reads the order before it asks to empty the cart.

#### Navigation rules

```ts
this.dispatchEvent(createMicroAppNavigationRequestEvent('/products/headphones-001'));
```

- The destination must be a path inside the shell. `https://…` and `//…` are rejected.
- Opening the current URL again adds no history entry.

#### Cart rules

- **Quantities.** An add is relative. An update sets the new total, and `0` removes the item.
- **Limits.** An item can have a quantity of up to 99. An add that goes over is rejected, not reduced.
- **Sign-in.** The shell rejects adds while the user is signed out, and Product Details disables its button to match. Items already in the cart can still be changed or removed.
- **Refusals.** When an app's cart request is refused, the app shows an error.

### What the shell does to a micro-app

| When | The shell |
| --- | --- |
| A route opens, from a link, the back button or a request | Sets `shellContext` and `appData`, then attaches the element |
| The user leaves the route | Detaches the element and keeps it |
| The "Signed in" switch or the cart changes | Sets both properties again on the app being shown. Others get theirs when they are next shown |

## Communication

| From | To | How |
| --- | --- | --- |
| Shell | Micro-app | Properties on the custom element: `shellContext` and `appData` |
| Micro-app | Shell | Request events, answered by the return value of `dispatchEvent` |
| Micro-app | Micro-app | Never directly. The shell passes it on through the URL or the cart |

### Shell to micro-app

The shell sets two properties:

- **`shellContext`** is the same for every micro-app, and carries the [sign-in state](#sign-in). `product-list` and `shopping-cart` receive it but do not use it.
- **`appData`** depends on the route. A route builds it with `createAppData`, from the path parameters, the URL and a cart snapshot. Product details gets `{ productId }`, and the cart and checkout get `{ cart }`. Micro-apps trust what the shell gives them. The shell does not trust them in return, and checks every manifest and request.

The shell always assigns a new object and never edits the old one, which is how the element notices the change. The element then passes it inwards:

| Built with | How a new property reaches the user interface |
| --- | --- |
| Lit and React | Lit's `updated()` renders the React tree again with new props |
| Lit and Angular | Lit's `updated()` calls `setInput` on the Angular component |
| Vue | The property is a prop of the Vue component |

Styling crosses the same boundary through the [design tokens](#styles).

### Micro-app to shell

Request events bubble and are `composed`, so they can leave the shadow root. They are also cancelable, which is how the shell refuses one.

The event must be dispatched from the custom element. The Lit elements do this themselves and pass callbacks to React. The Vue app uses `useHost()` instead of `emit()`, because events from `emit()` do not bubble and cannot be refused. The Angular component gets the element by injection, through `MICRO_APP_HOST`.

### Micro-app to micro-app

Micro-apps do not import, call or listen to each other. One can still affect another in two ways, both through the shell:

- **Through the URL.** `product-list` asks to open `/products/headphones-001`. The shell matches the route and gives `product-details` its `{ productId }`.
- **Through the cart.** One app asks for a change, and the next app shown gets the new snapshot.

This is the cart passing through three micro-apps in three frameworks:

```mermaid
sequenceDiagram
    participant P as product-details (React)
    participant S as Shell
    participant C as shopping-cart (Vue)
    participant O as order-checkout (Angular)
    P->>S: cart-item-add-requested { productId, quantity }
    S->>S: Check the app, its manifest and the item, then update the cart
    Note over S,C: The user opens /cart
    S->>C: appData = { cart: snapshot }
    C->>S: cart-item-update-requested { productId, quantity }
    S->>C: appData = { cart: new snapshot }
    Note over S,O: The user opens /checkout
    S->>O: appData = { cart: snapshot }
    O->>S: cart-clear-requested, once the order is placed
    S->>O: appData = { cart: empty snapshot }
```

### The shared contract

Both sides take their types, event helpers and checks from `packages/micro-app-contract`. It has two parts:

| Import | Covers |
| --- | --- |
| `@micro-frontend-lit/micro-app-contract` | The manifest, `shellContext` and navigation |
| `@micro-frontend-lit/micro-app-contract/commerce` | The cart's types, events and checks |

They are separate so that a shell without a cart does not depend on the commerce part.

The contract has one version, `SHELL_CONTRACT_VERSION`. Each manifest states the version its app was written for and the loader compares the two, so both sides find out that they disagree before any micro-app code runs. Events and data do not repeat it.

## Running it locally

**Prerequisite:** a Node version that satisfies the locked `jsdom` and Angular: 22.22.3 or later in 22.x, 24.15 or later in 24.x, or 26 and up.

**1. Install.** From the repository root:

```sh
npm run setup
```

This runs `npm ci` in every folder that has dependencies.

**2. Check the manifest URLs.** `shell/.env.development` already points at the local dev servers. To use other addresses, set the same variables in `shell/.env.development.local`. Vite ignores them in `.env.local`, because `.env.development` comes first.

A route whose variable is empty is left out. With none set, the shell reports "No micro-app routes were configured."

**3. Start everything** and open <http://127.0.0.1:5174>:

```sh
npm run dev
```

If one server stops, the script stops the others. Ports are fixed, so a port already in use is an error.

To work on one micro-app without the shell, run `npm run dev` in its folder. Its `index.html` supplies sample data in place of the shell.

### Tests and builds

From the root, these test and build every folder, four at a time:

```sh
npm test
npm run build
```

The same commands work inside one folder. The build also runs the type check.

Vite writes the manifest URLs into the shell **at build time**, so set them before `npm run build`, for example in `shell/.env.production`. `shell/.env.example` lists them. Without them, the built shell has no routes. To deploy, the shell's host must return `index.html` for unknown paths, and each micro-app's host must allow cross-origin requests from the shell.

## Adding a micro-app

This example adds a `promo-list` app at `/promotions`.

1. **Copy** `product-list/` to `promo-list/`, without `node_modules` and `dist`. In the copy, replace `product-list` with `promo-list` and `ProductList` with `PromoList`, in file names too. That also renames the custom element.
2. **Describe the app** in `manifest.json`. List the events it sends in `requests`, and the libraries it uses in `builtWith`. Then pick a free port in `vite.config.ts`, such as 5179.
3. **Register the route** in `shell/src/micro-app-routes.ts`. `appId` must equal the `id`:

   ```ts
   {
     appId: 'promo-list',
     path: '/promotions',
     manifestUrl: environment.VITE_PROMO_LIST_MANIFEST_URL,
     label: 'Promotions',
     inNavigation: true,
   },
   ```

4. **Set its address.** Declare `VITE_PROMO_LIST_MANIFEST_URL` in `shell/src/vite-env.d.ts`, and set it in `shell/.env.development` to `http://127.0.0.1:5179/micro-app-manifest.json`.
5. **Add the folder** to the lists in `scripts/develop.mjs` and `scripts/run-all.mjs`.
6. **Install and test** with `npm ci` and `npm test` in the new folder. Update the copied test to match the new app.

To show sign-in state, copy `my-profile` instead. `product-list` does not use `shellContext`. For an app that also gets `appData`, copy `product-details`.

For a Vue micro-app, copy `shopping-cart` instead, and for an Angular one, `order-checkout`. Both use TypeScript 6. `vue-tsc` 3.4 and Angular 22 do not support the TypeScript 7 used by the other folders.

## Current state

### Checked on 26 December 2026

These checks ran on macOS with Node 24.16.

| Check | Result |
| --- | --- |
| Tests | All 87 pass across the eight folders that have tests |
| Type checks and builds | All pass |
| Fresh clone | `npm run setup`, `npm test` and `npm run build` worked |
| In a browser, with the six dev servers | Adding to the cart, changing a quantity, placing an order, the profile page, sign-out, a refused request, the back button, an unknown path, and a failed load with "Try again" worked |
| Built apps, on separate local ports | Every page, adding to the cart, sign-out and opening a product's address directly worked |
| Each micro-app without the shell | All five pages worked |
| Adding a micro-app | `promo-list`, added with the steps above, passed its test and loaded in the built shell |
| Layout | Looked at in widths of 390, 1211 and 1440 pixels |

### Not tested

- **The contract package on its own.** It has no tests. The loader's tests cover its manifest check, and the shell's tests cover its cart checks. The shell's and micro-apps' tests use its navigation events.
- **The apps together.** The shell's tests replace the loader with a mock, and no automated test runs the shell with real micro-apps.
- **The files in `scripts/`** have no automated tests, and were not tried on Windows.
- **A real deployment.** The builds were only served locally.

### Known limits

- Product data is hard-coded, and duplicated in `product-list`, `product-details`, `shopping-cart` and `order-checkout`.
- The shell does not know the products, so it cannot check that a product exists or is in stock. The cart app shows an unknown product by its ID, without a price, and the checkout app will not order it.
- If nothing listens for a cart event, `dispatchEvent` still returns `true`. An app in a shell without cart support would report success.
- Every micro-app bundles its own framework. Each Lit and React `main.js` is about 210 to 240 KB before compression, the Angular one is about 240 KB, and the Vue one is about 75 KB.
- Micro-apps run in the same page as the shell, with full access to it. The checks on requests catch mistakes but are not a security boundary.
- Loading has no time limit. If a micro-app's server accepts the connection but never answers, the shell keeps showing the loading card. The rest of the shop still works.
