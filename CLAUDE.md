# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

ParkeoxFront is the Angular 19 frontend for Parkeox, a parking-management platform. It talks to a backend expected at `http://localhost:8080`. The codebase is written in **Spanish** (identifiers, comments, UI text) — match that convention when adding code.

## Commands

```bash
npm start            # ng serve — dev server at http://localhost:4200
npm run build        # production build to dist/parkeox-front
npm run watch        # dev build with --watch
npm test             # run all unit tests (Karma + Jasmine, headless Chrome)
ng test --include='**/login.component.spec.ts'   # run a single spec file
```

There is no linter configured. The build defaults to the `production` configuration.

## Architecture

**Standalone-component app.** Bootstrapped in `src/main.ts` via `bootstrapApplication(AppComponent, appConfig)`. There is no root `AppModule`. Providers (router, HttpClient + interceptors) live in `src/app/app.config.ts`.

**Layout-based routing** (`src/app/app.routes.ts`). Three layout components wrap child routes:
- `PublicLayoutComponent` — `''`, `services`, `contact` (marketing/public pages)
- `AuthLayoutComponent` — `login`, `register`
- `PanelLayoutComponent` — `panel/*`, **one shared panel for every role** (`USER`, `ADMIN`, `SUPERADMIN`). Do not create per-role layouts/folders.
  - Each child route declares who can open it with `canMatch` (`guards/auth.guard.ts`). When the same URL shows a different screen per role (e.g. `dashboard`, `licencias`, `configuracion`), the route is repeated — Angular takes the first match. Unknown/forbidden sections fall to `sinPermiso`, which redirects to the role's home.
  - Platform screens (empresas, usuarios, licencias of every company, roles y permisos) use `conRol(SUPERADMIN)` — they are never grantable. Everything else uses `acceso(alcance, Permisos.X)`: `'empresa'` = any role except SUPERADMIN (including roles the SUPERADMIN creates), `'todos'` = any role. What a user can open is decided by **permissions**, not by the role name.
  - What each user *sees* (sidebar with submenus, topbar search, profile links, role label, home route) comes from `core/constants/navegacion.ts` (`panelPara(rol, tiene)`, `inicioDe(rol, tiene)`). Items declare an `alcance` (`plataforma` | `empresa` | `todos`) and an optional `permiso`; `children` renders a collapsible submenu (children inherit the parent's alcance/permission and may use `queryParams`, e.g. `?tipo=ventas`). Adding a section = add the route in `app.routes.ts` + an item in `navegacion.ts`.

**Permissions** (`modulo.accion`, e.g. `tickets.crear`). The backend (`ParkeoX`, `PermissionConstants.java`) owns the catalog, stores them per role and enforces them with `@PreAuthorize`; the SUPERADMIN assigns them in `/panel/roles` and always has all of them. Frontend side:
- `core/constants/permisos.ts` mirrors the codes — keep it in sync with `PermissionConstants.java`.
- `PermisosService` starts from the JWT `permisos` claim; guards call `cargar()` (GET `/basics/permissions/me`, once per session) before matching panel routes.
- Global catalogs (marcas, tipos de vehículo, tipos de licencia, métodos de pago) share one generic screen, `features/panel/catalogos/catalogo.component.ts`; add a catalog = entry in `CATALOGOS` (`navegacion.ts`) + its fields in the component's `CONFIG`. Permissions follow `crud(modulo)`.
- Tarifas is shared: SUPERADMIN manages every company's; other roles with `tarifas.*` only their own (the backend filters and forces the company).
- Hide UI with `*siPermiso="P.TICKETS_CREAR"` (`shared/directives/si-permiso.directive.ts`), or a component getter using `permisos.tiene(...)` when the element already has `*ngIf`. Hiding is convenience only — the backend is the real check.

**Auth is JWT-in-localStorage.** No refresh flow.
- **One session per user.** The backend stores the current session id (`users.session_id`, JWT claim `sid`); a new login replaces it and older tokens get `401 {codigo: 'SESION_REEMPLAZADA'}`. `errorInterceptor` turns that into a logout with an explanatory dialog; `AuthService` pings `GET /auth/sesion` every 30 s (and when the tab regains focus) so idle sessions notice too, and calls `POST /auth/logout` on logout.
- Login (`features/dashboard/Login/login.component.ts`) POSTs to `/auth/login`, stores the returned `token` via `AuthService.saveToken`, then navigates to `AuthService.homeRoute()`: the role's preferred home (`SUPERADMIN`/`ADMIN` → `/panel/dashboard`, `USER` → `/panel/tickets`) if permitted, otherwise the first permitted section. A user with no permitted section is logged out by the `/panel` guard (`irAlInicio`).
- `AuthService` (`services/auth.service.ts`) decodes the JWT payload client-side with `atob` — read role via `getRol()` (checks both `rol` and `role` claims), plus `getNombre()`, `getcompany()`.
- `authGuard` (`guards/auth.guard.ts`) checks `isAuthenticated()` and matches the route's `data.role`; redirects to `/login` on failure.
- `authInterceptor` (`interceptors/auth.interceptor.ts`) attaches `Authorization: Bearer <token>` to every request **except** paths containing `/auth/login` or `/auth/register`.

**API services.** Each service hardcodes its backend URL as `http://localhost:8080/...` — there are **no Angular environment files**, so changing the backend host means editing each service. Backend endpoints are grouped by prefix:
- `/auth/*` — login/register
- `/basics/*` — users, company (`/basics/company/unique/:id`), tariffs (`/basics/tariff`)
- `/advanced/*` — tickets (`/advanced/ticket`)

All services live in `src/app/services/` — there is no per-feature `service/` colocation. Interfaces/models still colocate per feature (e.g. `features/panel/tickets/interface/`). Most service methods and models are typed as `any`.

**User feedback** uses SweetAlert2 (`Swal.fire`) directly in components/services rather than a wrapper.

## Directory layout

- `src/app/features/` — feature areas: `home`, `dashboard` (login/register/services/contacto), `panel` (every panel section for all roles; `sa-*` folders are SUPERADMIN-only screens)
- `src/app/layouts/` — the three shell components above
- `src/app/shared/components/` — reusable UI (navbar, footer, panel side-bar, topbar)
- `src/app/services/`, `guards/`, `interceptors/` — cross-cutting concerns
