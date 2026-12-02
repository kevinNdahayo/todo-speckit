# Data Model Reference

**Living snapshot** of the database schema on `dev` (MySQL via Sequelize; tables created by `sequelize.sync`).

## Tables

### `users` (Feature 1; profile fields editable via `PUT /todo/users/:id` since Feature 4)

| Field | Type | Rules |
|-------|------|-------|
| `id` | INTEGER PK | Auto-increment |
| `fName` | STRING | Required |
| `lName` | STRING | Required |
| `email` | STRING | Required, unique |
| `username` | STRING(100) | Required, unique; stored lowercase |
| `password` | STRING(255) | Required; bcrypt hash (excluded by `defaultScope`) |
| `role` | STRING(20) | Default `worker`; read-only via API |
| `createdAt` / `updatedAt` | DATE | Sequelize timestamps |

### `sessions` (Feature 1)

| Field | Type | Rules |
|-------|------|-------|
| `id` | INTEGER PK | Auto-increment |
| `token` | STRING(512) | Required; JWT value (cleared on logout) |
| `email` | STRING | Required |
| `expirationDate` | DATE | Required; creation + 24 hours |
| `userId` | INTEGER FK | Required → `users.id` (cascade delete) |
| `createdAt` / `updatedAt` | DATE | Sequelize timestamps |

### `lists` (Feature 2)

| Field | Type | Rules |
|-------|------|-------|
| `id` | INTEGER PK | Auto-increment |
| `name` | STRING(100) | Required; trimmed |
| `userId` | INTEGER FK | Required → `users.id`; set from `req.user.id` (cascade delete) |
| `createdAt` / `updatedAt` | DATE | Sequelize timestamps |

### `todos` (Feature 3)

| Field | Type | Rules |
|-------|------|-------|
| `id` | INTEGER PK | Auto-increment |
| `listId` | INTEGER FK | Required → `lists.id`; **cascade delete** with the list |
| `title` | STRING(255) | Required; trimmed |
| `completed` | BOOLEAN | Default `false` |
| `dueDate` | DATEONLY | Nullable; optional on create/update (Feature 5) |
| `userId` | INTEGER FK | Required → `users.id`; set from `req.user.id` |
| `createdAt` / `updatedAt` | DATE | Sequelize timestamps |

## Associations

| Association | Notes |
|-------------|-------|
| `User hasMany Session` / `Session belongsTo User` | FK `userId` |
| `User hasMany List` / `List belongsTo User` | FK `userId` |
| `List hasMany Todo` / `Todo belongsTo List` | FK `listId`, `onDelete: CASCADE` |
| `User hasMany Todo` / `Todo belongsTo User` | FK `userId` |

## Provenance

| Table | Introduced |
|-------|------------|
| `users`, `sessions` | Feature 1 |
| `lists` | Feature 2 |
| `todos` | Feature 3 (`dueDate` column: Feature 5) |
