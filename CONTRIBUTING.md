# Contributing

Thanks for helping. Saisanith Tools is free, has no accounts and no backend, and
processes files only in the browser. Contributions must keep it that way.

## Ground rules

- **Browser only.** No API routes, server-side processing, databases or uploads.
  Don't add a request to another server unless the tool's whole purpose is to
  make that request (and the page says so).
- **No paid or commercial AI APIs, ads or trackers.** The only analytics is
  Vercel Web Analytics page views (`components/layout/analytics.tsx`). Never
  send custom events containing file names, file contents or tool input.
- **No video.** Video processing, players, converters and libraries are out of scope.
- **Open-source licences only**, compatible with MIT for the bundle. Record every
  new runtime dependency in [docs/LICENSES.md](docs/LICENSES.md).
- **Be honest.** If a tool can't do something in a browser, mark it `limited` or
  `unsupported` in the registry with a `statusNote`. Never fake a result.
- **Don't switch checks off.** Fix lint, type and test failures rather than
  disabling the rule or skipping the test.

## Setup

Requires Node.js 20.9 or newer.

```bash
npm install          # also copies workers and WebAssembly into public/vendor
npm run dev          # http://localhost:3000
```

## Checks

```bash
npm run typecheck    # TypeScript
npm run lint         # ESLint, including React Compiler rules
npm test             # Vitest unit tests (tests/unit)
npm run build        # production build; generates every tool page
npm run test:e2e     # Playwright, against `next start` on port 3100 (run build first)
npm run check        # typecheck + lint + unit tests + build
```

The end-to-end suite opens every tool page and fails on crashes, CSP violations
or requests to other origins, then pushes real files through key tools.

## How the code is organised

| Path | What lives there |
|---|---|
| `data/tools/*.ts` | The registry: one entry per tool, grouped by category |
| `data/types.ts` | `ToolDef`, `EngineId`, status and processing types |
| `components/engines/` | Engines: one React component can power many tools via `config` |
| `components/tools/tool-runner.tsx` | Maps each `engine` id to a lazily loaded engine |
| `lib/processors/` | Pure processing code (PDF, image, audio, archive, data…), unit-tested |
| `lib/workers/` | Web Workers for heavy or risky work (hashing, regex) |
| `components/upload/file-drop.tsx` | Shared file input with signature-based validation |
| `hooks/` | Shared hooks, see below |
| `docs/TOOL_STATUS.md` | Generated from the registry; don't edit by hand |

## Adding a tool

1. If an existing engine can do it, add a registry entry in `data/tools/<category>.ts`
   with that `engine` and a `config` (read in the engine with `cfg(tool, key, fallback)`).
2. Otherwise write an engine in `components/engines/<name>.tsx` exporting
   `default function XEngine({ tool }: EngineProps)`, add its id to `EngineId` in
   `data/types.ts`, and register it in `tool-runner.tsx`.
3. Put processing logic in `lib/processors/` with unit tests in `tests/unit/`.
4. Regenerate the status doc and slug list:
   `UPDATE_DOCS=1 npx vitest run tests/unit/tool-status-doc.test.ts`.

## React patterns

Engines render only in the browser. The lint rules forbid setting state
synchronously inside effects, so use these instead:

- `useAsync(loader, deps)` for anything loaded from a file or computed
  asynchronously. It only returns results for the current inputs.
- `useDerivedState(source, init)` for editable state that should reset when its
  source (a file, a mode) changes.
- `useJob()` for user-started work with progress and cancel.
- `useNow(ms)` instead of reading the clock during render.
- For "generate again" buttons, bump a nonce that a `useMemo` depends on.

## Pull requests

Keep changes focused, run `npm run check` and the end-to-end tests, and say in
the description what you tested and in which browsers.
