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
| Logout revokes the token server-side, removes `localStorage.user`, routes to login | `POST /logout`, `MenuBar.vue` |
| Invalid login → `401` with the same message for unknown user and wrong password | `auth.controller.js` |

## Frontend session (Feature 1)

| Rule | Enforcement |
|------|-------------|
| Login/register response stored in `localStorage` key `user` | `Login.vue`, `Register.vue` |
| Bearer token attached to every API request | `services/services.js` request interceptor |
| `401` from API clears `user` and routes to login | `services/services.js` response interceptor |
| No session → any route except login/register redirects to login | `router.js` `authGuard` |
| Signed-in user opening login is redirected to home | `router.js` `authGuard` |

## Lists (Feature 2)

| Rule | Enforcement |
|------|-------------|
| A list belongs to one user forever; owner is set from the session, never the body | `list.controller.js` create |
| Every list read/update/delete is scoped by `userId = req.user.id` | `getAccessibleListOrNull` in `authorization.js` |
| Another user's list → `404` (never `403`) | `list.controller.js` |
| Names are trimmed; empty rejected; max 100 characters | API + `Dashboard.vue` rule (**"List name is required."**) |
| Lists are sorted alphabetically by name | API `order` + client re-sort after create/rename |

## Dashboard & app chrome (Feature 2)

| Rule | Enforcement |
|------|-------------|
| Route `home` is a single view `Dashboard.vue` (no sidebar split) with heading **My Lists** | `router.js`, `Dashboard.vue` |
| **+ New List** opens a create dialog; each row has **Items** (Feature 3), **Edit list** (rename dialog) and **Delete list** (confirm dialog) icons | `Dashboard.vue` |
| Empty state **"No lists yet. Create your first list."**; loading indicator; API errors in `<v-alert type="error">` | `Dashboard.vue` |
| `MenuBar` shows the user's name and **Sign out**; hidden on login and register | `MenuBar.vue`, `App.vue` |

## Todos (Feature 3)

| Rule | Enforcement |
|------|-------------|
| A todo belongs to one list and one user; both come from server context on create | `todo.controller.js` create |
| Parent list must be owned by the caller (else `404 List with id=… not found.`) | `getAccessibleListOrNull` |
| Todo reads/updates/deletes scoped by `userId = req.user.id` (else `404 Todo with id=… not found.`) | `getAccessibleTodoOrNull` |
| Titles trimmed; empty rejected; max 255 characters | API + `ListItemsDialog.vue` rule (**"Todo title is required."**) |
| New todos start `completed: false` | API create |
| Sort: incomplete first, then `createdAt` ascending | API `order` + client re-sort |
| Deleting a list deletes its todos | `List hasMany Todo` `onDelete: CASCADE` |

## List items UI (Feature 3)

| Rule | Enforcement |
|------|-------------|
| Todos are only managed inside the list-items dialog opened from a row's **Items** icon (title "&lt;list&gt; — Items"); no add-todo control on the lists view | `Dashboard.vue`, `ListItemsDialog.vue` |
| Each open fetches only that list's todos | `ListItemsDialog.vue` watcher |
| **+ Add Item** → add dialog; rows have checkbox, title, **Edit item** dialog, **Delete item** confirm | `ListItemsDialog.vue` |
| Completed todos are struck through and muted | `ListItemsDialog.vue` |
| Empty state **"No todos in this list yet."**; loading indicator; errors in `<v-alert type="error">`; **Close** returns to lists | `ListItemsDialog.vue` |

## Provenance

| Area | Introduced |
|------|------------|
| Authentication & sessions | Feature 1 |
| Lists, dashboard, MenuBar | Feature 2 |
| Todos and list-items dialog | Feature 3 |
