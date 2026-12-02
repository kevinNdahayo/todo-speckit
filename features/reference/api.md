# API Reference

**Living snapshot** of the REST API on `dev`. Base path: **`/todo/`** (backend port `3200`).

## Conventions

- Flat JSON responses (no `{ success, data }` envelope).
- Errors: `{ "message": "Human-readable explanation." }`.
- Authenticated routes: `Authorization: Bearer <token>`. Missing, unknown, revoked, or expired token → `401` with `{ "message": "Unauthorized! Please sign in again." }`.

## Auth (Feature 1)

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `POST` | `/todo/register` | No | Create a user and a session |
| `POST` | `/todo/login` | No | Authenticate; reuse or create a session |
| `POST` | `/todo/logout` | Yes | Revoke the current session token |

**Register body:** `{ "fName", "lName", "email", "username", "password" }`

**Login body:** `{ "username", "password" }` — username is trimmed and lowercased.

**Register (`201`) / Login (`200`) response:**

```json
{
  "userId": 1,
  "username": "jdoe",
  "email": "jdoe@example.com",
  "fName": "Jane",
  "lName": "Doe",
  "role": "worker",
  "token": "<jwt>"
}
```

**Logout (`200`):** `{ "message": "Signed out." }`

| Error | Status | Message |
|-------|--------|---------|
| Missing first / last name | 400 | `First name is required.` / `Last name is required.` |
| Missing email | 400 | `Email is required.` |
| Bad email format | 400 | `Enter a valid email address.` |
| Missing username | 400 | `Username is required.` |
| Missing password | 400 | `Password is required.` |
| Password < 8 chars (register) | 400 | `Password must be at least 8 characters.` |
| Duplicate username | 400 | `Username is already taken.` |
| Duplicate email | 400 | `Email is already registered.` |
| Wrong username or password | 401 | `Invalid username or password.` |

## Lists (Feature 2)

All list routes require auth and only touch rows where `userId = req.user.id`.

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/todo/lists` | Yes | Caller's lists, ordered by `name` A–Z |
| `POST` | `/todo/lists` | Yes | Create a list (`{ "name" }`); `userId` always from session |
| `PUT` | `/todo/lists/:listId` | Yes | Rename a list (`{ "name" }`) |
| `DELETE` | `/todo/lists/:listId` | Yes | Delete a list → `200 { "message": "List deleted." }` |

**List object (`200` / `201`):**

```json
{ "id": 1, "name": "Groceries", "userId": 42, "createdAt": "…", "updatedAt": "…" }
```

| Error | Status | Message |
|-------|--------|---------|
| Empty / whitespace name | 400 | `List name is required.` |
| Name > 100 characters | 400 | `List name must be 100 characters or fewer.` |
| Non-numeric `listId` | 400 | `List id must be a positive integer.` |
| List missing or owned by someone else | 404 | `List with id=<id> not found.` |

## Todos (Feature 3)

All todo routes require auth. The parent list must belong to the caller, and todo rows are matched on `id` **and** `userId = req.user.id`.

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/todo/lists/:listId/todos` | Yes | Todos in an owned list — incomplete first, then `createdAt` ascending |
| `POST` | `/todo/lists/:listId/todos` | Yes | Add a todo (`{ "title", "dueDate"? }`); `userId`/`listId` from server context, `completed: false` |
| `PUT` | `/todo/todos/:id` | Yes | Update `title`, `completed` (boolean) and/or `dueDate` (`YYYY-MM-DD` or `null` to clear; omit to keep) |
| `DELETE` | `/todo/todos/:id` | Yes | Delete a todo → `200 { "message": "Todo deleted." }` |

**Todo object (`200` / `201`):**

```json
{ "id": 10, "listId": 1, "title": "Buy milk", "completed": false, "dueDate": "2026-07-15", "userId": 42, "createdAt": "…", "updatedAt": "…" }
```

`dueDate` is a calendar date string or `null` (Feature 5).

| Error | Status | Message |
|-------|--------|---------|
| Empty / whitespace title | 400 | `Todo title is required.` |
| Title > 255 characters | 400 | `Todo title must be 255 characters or fewer.` |
| `completed` not a boolean | 400 | `Completed must be true or false.` |
| Invalid `dueDate` | 400 | `Due date must be a valid date in YYYY-MM-DD format.` |
| Non-numeric id | 400 | `List id must be a positive integer.` / `Todo id must be a positive integer.` |
| Parent list missing / not owned | 404 | `List with id=<id> not found.` |
| Todo missing / not owned | 404 | `Todo with id=<id> not found.` |

## Users / profile (Feature 4)

Self-access only: `:id` must equal the caller's `req.user.id`, otherwise `404`.

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/todo/users/:id` | Yes | Caller's own profile |
| `PUT` | `/todo/users/:id` | Yes | Update `fName`, `lName`, `email`, `username`; optional `password` |

**Update body:** `{ "fName", "lName", "email", "username", "password"? }` — omit `password` to keep the current one. `role` is ignored.

**Profile response (`200`):**

```json
{ "id": 42, "fName": "Jane", "lName": "Doe", "email": "jane@example.com", "username": "jdoe", "role": "worker", "createdAt": "…", "updatedAt": "…" }
```

| Error | Status | Message |
|-------|--------|---------|
| Password < 8 characters | 400 | `Password must be at least 8 characters.` |
| Missing first / last name, email, username | 400 | `First name is required.` / `Last name is required.` / `Email is required.` / `Username is required.` |
| Bad email format | 400 | `Enter a valid email address.` |
| Username / email used by another account | 400 | `Username is already taken.` / `Email is already registered.` |
| Another user's id | 404 | `User with id=<id> not found.` |

## Provenance

| Area | Introduced |
|------|------------|
| Auth endpoints | Feature 1 |
| List endpoints | Feature 2 |
| Todo endpoints | Feature 3 |
| User profile endpoints | Feature 4 |
| Todo `dueDate` field | Feature 5 |
