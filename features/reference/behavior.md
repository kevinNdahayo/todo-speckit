# Behavior & Rules Reference

**Living snapshot** of product rules currently in force on `dev`.

These files answer: *"What rules does the app enforce right now?"*  
They do **not** authorize new scope — implement only from `features/feature-*.md`.

| File | Role |
|------|------|
| [api.md](./api.md) | Routes / payloads |
| [data-model.md](./data-model.md) | Tables / columns |
| **This file** | Ownership, sort, validation, UI rules |

## Authentication & sessions (Feature 1)

| Rule | Enforcement |
|------|-------------|
| Sign in with **username + password**; username trimmed and lowercased | `auth.controller.js` login/register |
| Passwords hashed with bcrypt, `SALT_ROUNDS = 10`; hash never returned | `auth.controller.js`, `User` `defaultScope` |
| Registration password minimum 8 characters | API `400` + `Register.vue` rule |
| Email format `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` | API `400` + shared `emailRules` (`config/validation.js`) |
| Sessions last 24 hours; login reuses a non-expired session for the same user | `getOrCreateSession` |
| New users get role `worker` | `User.role` default |
| Every protected request resolves to one user (`req.user.id`) from a valid, non-expired session row | `authenticate` middleware |
| Logout revokes the token server-side, removes `localStorage.user`, routes to login | `POST /logout`, `Home.vue` |
| Invalid login → `401` with the same message for unknown user and wrong password | `auth.controller.js` |

## Frontend session (Feature 1)

| Rule | Enforcement |
|------|-------------|
| Login/register response stored in `localStorage` key `user` | `Login.vue`, `Register.vue` |
| Bearer token attached to every API request | `services/services.js` request interceptor |
| `401` from API clears `user` and routes to login | `services/services.js` response interceptor |
| No session → any route except login/register redirects to login | `router.js` `authGuard` |
| Signed-in user opening login is redirected to home | `router.js` `authGuard` |
| Home placeholder shows "Welcome, &lt;first name&gt;!" and a **Sign out** button; no `MenuBar` | `Home.vue` |

## Provenance

| Area | Introduced |
|------|------------|
| Authentication & sessions | Feature 1 |
