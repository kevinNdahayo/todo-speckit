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
| Logout revokes the token server-side, removes `localStorage.user`, routes to login | `POST /logout`, `MenuBar.vue` **Log out** |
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
| `MenuBar` is hidden on login and register | `App.vue` |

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

## Profile (Feature 4)

| Rule | Enforcement |
|------|-------------|
| A user can read and update only their own profile; other ids → `404` | `getAccessibleUserOrNull` |
| Fields trimmed; first/last name, email, username required; username lowercased | `user.controller.js` + `EditProfileDialog.vue` rules |
| Password optional on update; when given ≥ 8 characters and bcrypt-hashed | `user.controller.js` + dialog rules (**"Passwords do not match."**) |
| Duplicate username/email → `400` | `user.controller.js` |
| Password hash never returned; role read-only | `User` `defaultScope`, controller ignores `role` |
| After save, `localStorage.user` is refreshed (token kept) and `user-logged-in` is dispatched | `EditProfileDialog.vue` |

## Menu bar (Feature 4)

| Rule | Enforcement |
|------|-------------|
| App bar shows a user icon only — no standalone **Sign out** button | `MenuBar.vue` |
| User icon opens a dropdown with full name, username, email, **Edit Profile** (`oc-cta`) and **Log out** | `MenuBar.vue` |
| **Edit Profile** opens a dialog pre-filled from the session and `GET /todo/users/:id`; **Save** / **Cancel**; API errors in `<v-alert type="error">` and the dialog stays open | `EditProfileDialog.vue` |

## Due dates (Feature 5)

| Rule | Enforcement |
|------|-------------|
| `dueDate` is optional, calendar-only (`YYYY-MM-DD`, DB `DATEONLY`); `null` = no due date | `utils/dueDate.js`, `todo.model.js` |
| Invalid date → `400 Due date must be a valid date in YYYY-MM-DD format.` | `parseDueDate` |
| On update `dueDate: null` clears it; omitting it keeps the stored value | `todo.controller.js` update |
| Sort order unchanged (incomplete first, then `createdAt`) | API `order` |
| Add/edit dialogs have an optional date field; empty date sends `null` | `ListItemsDialog.vue` |
| Rows show "Due &lt;formatted date&gt;" when set | `ListItemsDialog.vue` + `formatDueDate` |
| Incomplete todos due before today (browser local date) are styled overdue (error color); completed todos never are | `isTodoOverdue` in `config/validation.js` |

## Provenance

| Area | Introduced |
|------|------------|
| Authentication & sessions | Feature 1 |
| Lists, dashboard, MenuBar | Feature 2 |
| Todos and list-items dialog | Feature 3 |
| Profile, profile dropdown, single Log out | Feature 4 |
| Todo due dates, overdue styling | Feature 5 |
