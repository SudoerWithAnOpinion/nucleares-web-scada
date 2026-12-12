# Nucleares web

A SvelteKit frontend built as static files for a simple webserver. The Nucleares
in-game webserver will provide the backend; no backend connection is configured yet.

## Development

Install Nix with flakes enabled and, optionally, direnv with its shell hook.
Then enter the development environment:

```sh
direnv allow
# Or, without direnv:
nix develop
```

The flake supplies Node.js, pnpm, and Playwright's browsers. JavaScript
dependencies are managed separately by pnpm:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

## Checks and tests

```sh
pnpm check
pnpm lint
pnpm test
```

`pnpm test:unit` starts Vitest in watch mode; `pnpm test:e2e` runs Playwright.
The Playwright package versions are pinned to match the browsers in the locked
nixpkgs input. When updating that input, update both `playwright` and
`@playwright/test` to the version of `playwright-driver` in nixpkgs.

## Internationalization

Paraglide uses the example English and Spanish locales in
`project.inlang/settings.json`, with messages in `messages/`. Visit
`/demo/paraglide` to try the language switcher. Adjust the locales and messages
for the application as needed.

## Styling

UnoCSS is configured with the Tailwind CSS v4-compatible Wind4 preset in
`uno.config.ts`. Utility classes can be used in Svelte components, including
Svelte class directives.

## Building and serving

```sh
pnpm build
pnpm preview
```

The static adapter prerenders pages into `build/`. Deploy that directory to a
webserver configured to serve directory indexes (for example, `/es/` as
`/es/index.html`). `pnpm preview` is intended for local verification.
Browser requests to a separately hosted game backend will require that backend
to permit the frontend's origin via CORS, or a same-origin reverse proxy.

Consider: https://www.layerchart.com/ for graphs
Nucleares API: https://nucleares.fandom.com/wiki/Webserver
