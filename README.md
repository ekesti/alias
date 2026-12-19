## `@ekesti/alias`

Canonical vanity import root for `ekesti.dev`, built with zero runtime dependencies on TypeScript + Bun. Runs identically as a Cloudflare Worker (`src/worker.ts`) and a local Bun server (`src/server.ts`).

### Stack

- **Runtime & tests:** Bun (`bun test`, `bun --watch src/server.ts`)
- **Typecheck & lint:** `oxlint` (`typeAware`, `typeCheck`, `tsgo`)
- **Formatting:** `oxfmt`
- **Environment:** Nix flake (`flake.nix`) + `direnv` (`.envrc`)
- **Deploy target:** Cloudflare Workers (`wrangler.toml`)

### Development

```sh
direnv allow
bun install
bun run dev        # http://localhost:8787
bun run build      # bundles dist/worker.js for Cloudflare Workers
bun test
bun run check
bun run fmt:check
```

### Structure

- `registry.json` — Single-source-of-truth package catalog at project root
- `src/assets/` — Real `styles.css`, `mark.svg`, `favicon.svg`, and `copy.js`
- `src/templates/` — Real HTML page templates (`layout.html`, `go-import.html`, `index.html`, `package.html`, `not-found.html`) and reusable `partials/`
- `src/render.ts` — Strict `{{escaped}}` / `{{{raw}}}` template renderer
- `src/registry.ts` — Typed loader and alias resolver backed by `registry.json`
- `src/pages.ts` — Page view-model composition
- `src/handler.ts` — Pure Web-standard HTTP router
- `src/worker.ts` / `src/server.ts` — Cloudflare Workers and Bun entrypoints

### Endpoints

- `GET /` — Browser package directory (or JSON with `Accept: application/json`)
- `GET /registry.json` — Machine-readable registry catalog
- `GET /<pkg>[/<subpath>]?go-get=1` — Go `go-import` / `go-source` HTML meta tags
- `GET /<pkg>[/<subpath>]` — Browser detail page with copyable `go get` / `go tool` snippets
- `GET /<pkg>[/<subpath>]?redirect=1` — `302` redirect to docs or source
- `GET /favicon.svg`, `GET /robots.txt`, `GET /sitemap.xml`, `GET /llms.txt`

### Adding a Package

Add an entry to `packages` in [registry.json](registry.json) and deploy. Since `ekesti.dev` is dedicated solely to this Worker (`ekesti.dev/*`), no code or route changes are needed.
