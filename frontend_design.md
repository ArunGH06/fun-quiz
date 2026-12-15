# Admin Panel Architecture — Reusable Design Pattern

Analysis of this codebase's architecture, written for reuse in new projects. No project-specific business content — pure pattern.

## Stack

React 19, TypeScript, Vite 6, TanStack React Query 5, react-router-dom 7, axios, Tailwind CSS 4 (CSS-first `@theme` config, no `tailwind.config.js`), react-toastify, dayjs, lucide-react.

## 1. App Bootstrap & Routing

- `main.tsx`: `<QueryClientProvider><App/><ToastContainer/></QueryClientProvider>` inside `<StrictMode>`. Toast container mounted once globally — features never mount their own.
- `App.tsx`: `BrowserRouter > AuthProvider > Routes`.
  - `/login` outside guard.
  - Guard route `<Route element={<ProtectedRoute/>}>` wraps a layout route `<Route element={<DashboardLayout/>}>` wrapping all authenticated pages.
  - Catch-all `*` → `<Navigate to="/" replace/>`.
- `ProtectedRoute.tsx`: reads `isAuthenticated` from `useAuth()`. False → `<Navigate to="/login" replace state={{from: location}}/>` (preserves attempted path for post-login redirect). True → `<Outlet/>`. Standard "guard renders Outlet" + nested route grouping — zero per-page boilerplate.
- Route convention per resource: `/{resource}` (list), `/{resource}/new` (create), `/{resource}/:id/edit` (edit) — one list page + one shared form page handling both create/edit modes.
- No `React.lazy` used — static top-level page imports. Decide explicitly for new project rather than copying.

## 2. Auth Pattern

- `storage.ts`: typed localStorage wrapper. `STORAGE_KEYS` const centralizes every persisted key with namespaced strings (`appname.auth.token`). `storage.get<T>/set<T>/remove/clear` guard on availability (private-mode safe) and swallow parse errors. Nothing outside this module touches `localStorage` directly.
- `AuthContext.tsx`: holds only `{user, isAuthenticated, authenticate, logout}` — no API logic. `user` hydrated lazily from storage on mount (`useState(() => storage.get(...))`) so refresh keeps session, no loading flash. `authenticate(result)` persists tokens+user, updates context. `logout()` clears storage, resets state, toasts.
- `useAuthQueries.ts`: `useLoginMutation()` wraps service call in `useMutation`, toasts on success/error. Does NOT call `authenticate()` itself — left to the page, keeping mutation side-effect-free re: global state.
- `LoginPage` (smart) vs `LoginView` (dumb, presentational, owns only local field state) — page/view split repeated across every feature (see §7).
- **End-to-end flow**: LoginPage submits → mutation posts credentials → on success page calls `authenticate()` (persist + context update) → axios request interceptor auto-attaches token to every call → axios proactively/reactively refreshes (see §3) → on terminal failure, axios itself clears storage + hard-redirects to `/login` (bypasses React state; axios lives outside component tree).

## 3. HTTP/API Layer

- One shared `axiosClient` (`axios.ts`), `baseURL` + timeout set once.
- **Two-tier token refresh**:
  - *Proactive*: request interceptor decodes JWT payload locally (base64 `token.split('.')[1]`), computes lifetime-used %; if ≥85%, awaits refresh before sending (skipped for auth endpoints).
  - *Reactive*: response interceptor catches 401, and if request had a token / not already on login / not the refresh call itself / not already retried (`_retry` flag), refreshes once + replays original request.
  - *Single-flight dedup*: module-level `currentRefreshPromise` ensures concurrent triggers share one in-flight refresh call, cleared in `.finally()`.
  - *Terminal failure*: refresh throws → `storage.clear()` + `window.location.assign('/login')` (hard nav, not router) + toast.
  - All errors funnel through `toApiError(error): ApiError {status, message, data}` — single normalized shape every service call rejects with.
- `httpClient.ts`: thin typed verb wrapper (`get/post/put/patch/delete`) returning `Promise<T>` (unwraps `.data`) — services never see raw Axios response.
- **Service file convention** (e.g. `planService.ts`):
  - Public `*Input` interface (camelCase, UI-facing) distinct from private `*Dto` interface (snake_case, wire format) — explicit anti-corruption layer.
  - `fromDto(dto)` / `toDto(input)` pure mapping functions bridge the two, handling API quirks (stringified numbers, field-name mismatches between GET/POST) inline with comments.
  - Pagination: wire `Paginated<T>` (`page`, `page_size`, `total`, `total_pages`) mapped to domain `{items, page, pageSize, total, totalPages}` — every list endpoint follows this.
  - Exported service object: `list`, `getById`, `create`, `update`, `remove`, plus resource-specific actions — thin wrappers over `httpClient` + `fromDto`/`toDto`.

## 4. Data-Fetching Pattern (React Query)

- `queryClient.ts`: single `queryKeys` registry — one entry per domain, each with `.all` (`['plans'] as const`) and `.detail(id)` builder. Centralizing keys keeps cache invalidation consistent across features. Shared `queryClient` instance: `staleTime: 30_000, refetchOnWindowFocus: false, retry: 1`.
- One hook file per domain under `src/hooks/query/use<Domain>Queries.ts`:
  - `use<Domain>sQuery(params)` — list query; `placeholderData: keepPreviousData` for paginated lists to avoid flicker.
  - `use<Domain>Query(id)` — detail query, `enabled: Boolean(id)` (no-ops until id exists — powers shared create/edit form page).
  - Mutations (`useCreateX/useUpdateX/useDeleteX` + bespoke toggles): fixed shape — `mutationFn` calls service, `onSuccess: qc.invalidateQueries({queryKey: queryKeys.x.all}) + notify.success(...)`, `onError: (e) => notifyError(e, fallback)`.
  - Update mutations take composite payload `{id, input}`; toggle mutations take `{id, flag}` and branch inside `mutationFn`.

## 5. Forms Pattern

- `validation.ts` — small config-driven validator engine, framework-agnostic:
  - `Validator<T> = (value, values) => string | undefined`, `Schema<T> = Record<string, Validator<T>[]>`.
  - Factories: `required(msg)`, `positive(msg)`, `max(n, msg)`, `minLength(n, msg)`, `custom(fn)` (fn gets whole `values` — used for cross-field rules).
  - `validate(values, schema)` — first failing rule per key wins, returns `Errors` map.
- `useForm.ts` exposes two hooks:
  - `useForm<T>(initial, schema)` — fully managed values+errors, for simple 1:1 forms.
  - `useValidation<T>(schema)` — **errors-only** companion, used by every real form instead of `useForm` (forms need per-field `useState` for conditional fields / derived payload shapes). Exposes `{errors, clearError(key), runValidate(values): boolean, setErrors}`.
- Real form usage pattern (colocated in one file, e.g. `PlanForm.tsx`):
  1. Local `*FormShape` interface for validation (may differ from API `Input` type).
  2. `const xSchema: Schema<XFormShape> = {...}` above the component.
  3. One `useState` per field, `useValidation<XFormShape>(schema)`.
  4. Each input's `onChange` both updates state and calls `clearError(field)` inline.
  5. `handleSubmit` builds validation-shape object → `runValidate` → hand-assemble final `*Input` DTO (trim/coerce/conditional spread) → call `onSubmit` prop.
  6. Form component is dumb re: persistence — `onSubmit/onCancel/isLoading/mode/initialValue` all props; parent page owns mutations + navigation.

## 6. Reusable UI Components

Lightly-styled (Tailwind baked in via semantic `brand-*` tokens, not headless), consistent conventions across the kit:
- Common props: `error?: string` (renders shared `FieldError`), `label`, `required`, `className` (wrapper) vs `inputClassName` (inner element).
- `Table<T>({columns, data, rowKey, isLoading?, skeletonRows, emptyMessage?, onRowClick?, rowClassName?})` — generic, `Column<T> = {key, header, render?, className?, fixed?: 'left'|'right'}`. Supports sticky/frozen columns (measures header widths via `useLayoutEffect` to compute cumulative offsets), animated skeleton rows while loading.
- `Pagination` — pure `buildRange(page, totalPages, siblingCount)` function computes ellipsis-truncated page list, isolated from render (portable/testable).
- `SearchSelect` (single) / `MultiSelect` (multi + "N selected" pill + clear-all) share option shape `{id, label, sublabel?}` but are separate components, not unified generic — known duplication worth consolidating fresh.
- `ConfirmationModal` — fully controlled (`open` prop, no internal state), `variant: 'danger'|'primary'` drives icon + button style, Escape-to-close, proper `role="dialog" aria-modal aria-labelledby`.
- Barrel `components/ui/index.ts` re-exports every component **and** its prop types — whole kit imported from one path, never deep-imported.

## 7. Feature Module Anatomy

```
src/features/<feature>/
  index.ts                – barrel: exports pages only (not components/services)
  pages/
    <Feature>Page.tsx       – smart list container
    <Feature>FormPage.tsx   – smart create/edit container (same file/component for both modes)
  components/
    <Feature>View.tsx       – dumb list view (table + pagination + confirm modals)
    <Feature>Form.tsx       – dumb form view
```
- List page: owns pagination/search UI state (debounced search resets page to 1), calls list query + delete/toggle mutations, renders View passing data + navigation callbacks (`onCreate → navigate('/x/new')`, `onEdit → navigate('/x/:id/edit')`).
- View: pure presentational, holds only transient local UI state (pending-delete/pending-toggle for confirm modals), defines `Column<T>[]` inline with formatters, renders `<Table>` + `<Pagination>` + `<ConfirmationModal>`s.
- FormPage: reads `:id`, derives `isEdit`, fetches detail query only when editing, shows inline skeleton while loading, redirects to list if target missing, wires create/update mutations, navigates back on success. **Same component handles both create and edit** via `mode` + `initialValue` presence.
- Form: pure, zero routing/query knowledge (per §5).
- Types split: domain entity types live in shared `types.ts`; wire/DTO/input/list-params types live colocated in the service file — **domain type shared, transport type local**.
- Query hooks live outside feature folders, under global `hooks/query/` — feature folders don't define their own CRUD query hooks. Exception: smaller "settings"-style features may have local `hooks/`/`api/` subfolders for lightweight, non-full-CRUD fetches.
- Feature barrel exports pages only — components/services reached via relative imports within pages, not publicly re-exported.

## 8. Layout/Shell

- `DashboardLayout` (router layout route): renders `<Sidebar>` + matching-width spacer (so content doesn't sit under the fixed sidebar) + flex column with sticky header (mobile hamburger + title) + `<main><Outlet/></main>`.
- `Sidebar`: fixed-position, slides via transform classes (`translate-x-full`/`translate-x-0`) driven by `isMobileOpen`, always visible at `lg:` breakpoint. Nav items as local `as const` array `{to, label, Icon}` mapped to `<NavLink>` with render-prop active styling. Footer shows authenticated user + logout button behind a confirmation modal.
- Avoid maintaining two shell components (this codebase has a dead unused `AppShell.tsx` superseded by `DashboardLayout`+`Sidebar` — pick one shell pattern only).

## 9. Notifications

- `notify.ts`: thin wrapper over toast lib — `notify.success/error/info/warn(message)`. All position/timing/theme config lives once on the root `<ToastContainer/>`, not per-call.
- `notifyError(error, fallback)`: best-effort message extraction chain (`ApiError.message ?? Error.message ?? fallback`) → toast. Standard body for every mutation's `onError`. Features never import the toast lib directly — always through this module.

## 10. Types Strategy

- One flat shared `types.ts` holds only **domain entity interfaces** (camelCase, post-DTO-mapping shape) used across features/services/views.
- Wire DTOs, request-input shapes, list/pagination-params types are NOT here — colocated per-service in `services/*Service.ts`.
- Split: `types.ts` = domain model shared app-wide; `*Service.ts` = that service's private wire contract + public input contract. No per-feature `types.ts` files.

## 11. Styling Conventions

- Tailwind 4 via `@tailwindcss/vite` plugin, CSS-first config: theme tokens declared in `index.css` via `@theme {...}` (no JS config file). Semantic color tokens (`--color-brand-bg`, `--color-brand-text-primary`, `--color-brand-success/warning/error`, etc.) consumed as utility classes — never raw hex/default-palette classes in components. **Most reusable bit**: define a small semantic color-token set once, swap values per project.
- No `clsx`/`cva`/`tailwind-merge` — class composition via template literals + ternaries directly in JSX. Consider adding one of these for a new project if conditional class logic grows complex.
- Recurring pattern: local `const` string bundles for shared class groups near top of file (e.g. `BASE_INPUT`, `HEADER_ROW`) instead of a separate styles module — keeps components self-contained.
- Font stack: Google Fonts imported in `index.css`, mapped to `--font-serif/--font-sans/--font-accent` theme vars for heading/body/accent roles.
- Reusable soft-shadow utility class defined once in `index.css`, reused across cards/modals instead of repeating a shadow string.

### 11.1 Color Tokens (concrete values)

Defined once in `src/index.css` under `@theme {...}`, a "luxury/editorial" palette — warm off-white background, gold accent stroke, near-black text, muted semantic status colors (not saturated defaults):

| Token | Value | Role |
|---|---|---|
| `--color-brand-bg` | `#FFFEFB` | page background |
| `--color-brand-header-bg` | `#F2F0EC` | subtle section/header background, secondary button bg |
| `--color-brand-card-bg` | `#FFFFFF` | card/modal surface |
| `--color-brand-stroke` | `#C28207` | primary accent (gold) — links, active icons, primary button bg |
| `--color-brand-stroke-secondary` | `#E7DFD0` | borders, dividers, hover states |
| `--color-brand-text-primary` | `#1E1E1E` | headings, primary body text |
| `--color-brand-text-secondary` | `#5F5F5F` | secondary/supporting text |
| `--color-brand-text-muted` | `#8D8D8D` | placeholders, disabled, empty-state text |
| `--color-brand-success` | `#2E7D32` | success status |
| `--color-brand-warning` | `#ED6C02` | warning status |
| `--color-brand-error` | `#D32F2F` | error/destructive status |

Rule: components reference tokens (`bg-brand-card-bg`, `text-brand-error`), never raw hex. **Known drift to avoid replicating**: a few spots (e.g. some status badges) hardcode `text-[#2E7D32]`/`text-[#D32F2F]` or `bg-green-100`/`bg-red-100` instead of the token — always go back through `brand-*` classes so a future palette swap is a one-file change.

### 11.2 Fonts

- `--font-serif`: "Cormorant Garamond" — page titles (`h1`) and section headings (`h2`/`h3`). Editorial/luxury feel.
- `--font-sans`: "Inter" — default body font (set on `body` directly), form inputs, table cells, buttons.
- `--font-libre`: "Libre Baskerville" — declared as a third accent option but not meaningfully used yet; drop it for a new project unless a real accent role is identified first.
- All three imported once via a single Google Fonts `@import` at the top of `index.css` — no per-component font imports.

### 11.3 Core Visual Patterns (exact class strings)

Copy these as the starting shell for any new list/detail page — they are the load-bearing, consistently-repeated patterns across every feature view:

- **Page wrapper**: `space-y-8` (page-level vertical rhythm between title block, cards, etc).
- **Card container** (main content card, KPI card, modal): `bg-brand-card-bg p-6 rounded-2xl border border-brand-stroke-secondary luxury-shadow` (+ `space-y-4` or `flex flex-col` as needed). Smaller KPI/stat cards use `p-5` instead of `p-6` — same radius/border/shadow otherwise.
- **Page heading**: `font-serif text-3xl font-semibold text-brand-text-primary tracking-tight` for the `h1`, with a subtitle directly below: `text-brand-text-secondary text-sm font-sans mt-1`.
- **Card/section heading**: `font-serif text-lg font-bold text-brand-text-primary flex items-center gap-2` with a leading `lucide-react` icon at `w-4 h-4 text-brand-stroke` (use `w-5 h-5` only for a page's single most prominent section icon).
- **Row-action icon button** (edit/view/etc in tables): `p-1 text-brand-text-secondary hover:text-brand-stroke hover:bg-brand-header-bg rounded transition-colors` wrapping an icon at `w-4 h-4`; destructive variant swaps hover color to `hover:text-brand-error`.
- **Status/badge pill** — standardize on: `inline-block px-2 py-0.5 rounded-full text-[10px] lg:text-[12px] font-semibold tracking-wider font-mono uppercase` + semantic bg/text pair (e.g. `bg-green-100 text-brand-success` / `bg-red-100 text-brand-error`). **Known drift**: this pill shows up in at least 4 slightly different forms across features (missing `rounded-full`/`px-2 py-0.5` in one place, missing `tracking-wider` in another, hardcoded hex instead of tokens in another, missing `font-mono uppercase` in another). Pick one canonical version and reuse it as a shared `<Badge>`/`<StatusPill>` component instead of re-typing the class string per feature.
- **Icon sizing scale**: `w-5 h-5` (rare, single hero/section icon) → `w-4 h-4` (default: section headings, row-action buttons, most inline icons) → `w-3 h-3` (small inline icons inside compact buttons/badges, e.g. bulk-action bar).
- **Spacing scale**: `space-y-8` page-level; `p-6`/`p-5` card padding; `gap-6` two-column layout gaps; `gap-5` KPI grid gaps; `gap-4` header/filter/toolbar row gaps; `gap-2`/`gap-1` inline icon+text gaps. Section dividers: `pb-4 border-b border-brand-stroke-secondary mb-4` (keep this one value consistent — it currently varies between `mb-4`/`mb-5`/`mb-6` across files).

### 11.4 Known Issues Not To Replicate

- `animate-fade-in` is applied on nearly every page wrapper (11+ files) and on `ConfirmationModal`, but no matching `@keyframes`/animation is defined anywhere (no rule in `index.css`, no `tailwind.config.js`, no `tailwindcss-animate` dependency). It is currently a dead no-op class. For a new project, either implement the keyframe (simple opacity/translate fade via `@theme` in Tailwind 4) or drop the class entirely rather than copying a class name with no effect.
- One section heading uses an invalid arbitrary-value class (`text-brand-[#1E1E1E]`) instead of the `text-brand-text-primary` token — a typo, not a pattern. Watch for this class of mistake (token name + stray arbitrary hex) when copying heading markup between files.

## Summary: What to Replicate

1. Feature-based folders, each with `pages/` (smart) + `components/` (dumb) — page/view split everywhere.
2. Global `hooks/query/use<Domain>Queries.ts` per domain; centralized `queryKeys` registry; fixed mutation triad (invalidate + toast success / toast error).
3. Service layer with `Input`/`Dto` split + `fromDto`/`toDto` mappers as an anti-corruption layer against wire-format quirks.
4. Single axios instance with proactive+reactive token refresh, single-flight dedup, and a normalized `ApiError` shape.
5. `useValidation` + colocated schema pattern for forms; dumb form components driven entirely by props.
6. One typed localStorage wrapper (`storage.ts`), one toast wrapper (`notify.ts`) — nothing else touches those globals directly.
7. Guard-renders-Outlet auth routing (`ProtectedRoute`) + nested layout route for the authenticated shell.
8. Domain types shared in one file; transport types colocated per-service.
9. Semantic CSS-variable color tokens via Tailwind 4 `@theme`, never hardcoded colors in components.