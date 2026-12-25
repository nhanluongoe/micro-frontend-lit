# micro-frontend-lit

A small example of a micro-frontend architecture. A plain TypeScript **shell** owns the page, the URL and the sign-in state. It loads independently built **micro-apps** at runtime. Each micro-app is a custom element built with Lit, and the shell only knows it through a JSON manifest.

The demo is a small shop with a product list, a product details page and a profile page.

## The parts

| Folder | What it is | Dev port |
| --- | --- | --- |
| `shell/` | Host page: routing, navigation, sign-in state, mounting | 5174 |
| `product-list/` | Micro-app for `/products` | 5175 |
| `product-details/` | Micro-app for `/products/:productId` | 5176 |
| `my-profile/` | Micro-app for `/profile` | 5173 |
| `packages/micro-app-loader/` | Fetches a manifest, imports the module, creates the element | |
| `packages/micro-app-contract/` | Shared types and constants, plus manifest and navigation request validation | |
| `packages/vite-plugin-micro-app-manifest/` | Vite plugin that serves and builds each app's `micro-app-manifest.json` | |
| `scripts/develop.mjs` | Starts all four dev servers together | |

Each folder has its own `package.json` and lockfile. There is no npm workspace: shared packages are linked with `file:` dependencies.

### Where Lit fits

Lit provides the custom element around each micro-app: its shadow root, its reactive properties and its lifecycle. The user interface inside that element is **React**, mounted into the shadow root. The shell uses neither.

The shell depends only on the custom element, so a micro-app written entirely in Lit would work the same way. This repository does not contain one yet.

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
5. **Reuse.** The shell keeps one element per app. Leaving a route detaches the element, and returning attaches the same one. The React tree is unmounted and rebuilt each time, so React component state is lost.

If a load fails, the shell shows an error card in place of the app. A failed load is not cached, so visiting the route again retries it. If the user navigates away during a load, the late result is not mounted.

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
  "shellContract": { "name": "commerce-shell", "version": 1 },
  "assets": { "javascript": "./main.js", "styles": ["./main.css"] },
  "capabilities": {
    "consumes": ["appData", "auth"],
    "requests": ["navigation"]
  }
}
```

Only two capabilities are enforced:

- `appData` in `consumes` is required if the route supplies data.
- `navigation` in `requests` is required to change the URL.

`identity` and `auth` are descriptive only. The shell gives the full context to every micro-app, whatever its manifest says.

### Styles

Each element loads its own stylesheet through a `<link>` in its shadow root, then mounts React once the stylesheet has loaded. The URL is resolved from the module (`import.meta.url`), so it points at the micro-app's server and not the shell's. The loader also resolves `assets.styles` from the manifest, but nothing uses the result.

## Routing

Routes are defined in `shell/src/micro-app-routes.ts`:

| Path | Micro-app | In the navigation bar |
| --- | --- | --- |
| `/products` | `product-list` | Yes |
| `/products/:productId` | `product-details` | No |
| `/profile` | `my-profile` | Yes |

- `/` redirects to `/products` when that route is configured.
- Static segments win over parameters, so `/products/featured` would beat `/products/:productId`.
- Invalid, duplicate and ambiguous routes throw an error when the shell starts.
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

The "Authenticated user" checkbox switches between a hard-coded user, Jane Doe, and signed out. On each change the shell assigns a new `shellContext` object to every loaded element. Lit sees the new object and the micro-app passes it on to React.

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

## Running it locally

**Prerequisite:** a Node version that satisfies the locked `jsdom`: 22.22.2 or later in 22.x, 24.15 or later in 24.x, or 26 and up.

**1. Install.** Run this from the repository root. The two packages in the list need their own install: without it, the shell's type check fails and the micro-apps cannot start or build. `micro-app-contract` has no dependencies, so it is not in the list.

```sh
for dir in packages/micro-app-loader packages/vite-plugin-micro-app-manifest \
  shell product-list product-details my-profile; do
  (cd "$dir" && npm ci)
done
```

**2. Tell the shell where the manifests are.** Create `shell/.env.local`:

```sh
VITE_PRODUCT_LIST_MANIFEST_URL=http://127.0.0.1:5175/micro-app-manifest.json
VITE_PRODUCT_DETAILS_MANIFEST_URL=http://127.0.0.1:5176/micro-app-manifest.json
VITE_MY_PROFILE_MANIFEST_URL=http://127.0.0.1:5173/micro-app-manifest.json
```

A route whose variable is empty is left out. With none set, the shell reports "No micro-app routes were configured."

**3. Start everything** and open <http://127.0.0.1:5174>:

```sh
npm run dev
```

If one server stops, the script stops the others. Ports are fixed, so a port already in use is an error.

To work on one micro-app without the shell, run `npm run dev` in its folder. Its `index.html` supplies a sample `shellContext`.

### Tests and builds

Run `npm test` or `npm run build` inside a folder. There is no root command for either. The build also runs the type check.

Vite writes the manifest URLs into the shell **at build time**, so set them before `npm run build`. To deploy, the shell's host must return `index.html` for unknown paths, and each micro-app's host must allow cross-origin requests from the shell.

## Adding a micro-app

This example adds a `promo-list` app at `/promotions`.

1. **Copy** `product-list/` to a new folder, without `node_modules` and `dist`. Rename the package, classes and files.
2. **Name the element.** Set `MICRO_APP_ID` and `MICRO_APP_ELEMENT` in `src/micro-app-manifest.ts`. The element name must contain a hyphen, so `promo-list` works and `promotions` does not. Also update the tag in `index.html` and the `HTMLElementTagNameMap` entry.
3. **Declare capabilities** in the same file: `appData` if the route passes data, `navigation` if the app changes the URL.
4. **Pick a free port** in `vite.config.ts`, such as 5177. Keep the `cors` entry for the shell.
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

## Current state

### Checked on 25 December 2026

These checks ran on Linux with Node 22.24, from a fresh copy and the install steps above.

| Check | Result |
| --- | --- |
| Tests | All 50 pass across the six folders that have tests |
| Type checks and builds | All pass |
| In a browser, with `npm run dev` | Product selection, sign-out, profile, back button, reload on a product page and unknown paths worked |
| Built apps, served with `vite preview` | A product page opened directly and loaded correctly |
| Adding `promo-list` with the steps above | It built and loaded in the shell |

### Missing

- **An example environment file.** The variable names above come from `shell/src/vite-env.d.ts`.
- **Routes in the included `shell/dist`.** It was built without manifest URLs, so it has no routes. Set the variables and rebuild before using it.

### Not tested

- **The contract package on its own.** It has no tests. The loader's tests cover its manifest validation, and the shell's and micro-apps' tests use its navigation events.
- **The apps together.** The shell's tests replace the loader with a mock, and no automated test runs the shell with real micro-apps.
- **`scripts/develop.mjs`** has no automated tests, and it was not tried on Windows.
- **A real deployment.** The builds were only served locally with `vite preview`.

### Known limits

- Product data is hard-coded, and duplicated in `product-list` and `product-details`.
- Every micro-app bundles its own copy of Lit and React. Each `main.js` is about 275 to 325 KB before compression.
- Micro-apps run in the same page as the shell, with full access to it. The capability checks catch mistakes but are not a security boundary.
