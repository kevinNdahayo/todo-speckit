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

## Provenance

| Area | Introduced |
|------|------------|
| Auth endpoints | Feature 1 |
