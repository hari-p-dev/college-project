# course-saas-backend

Express + TypeScript REST API for the Learn2Drive SaaS platform.

## Stack

- **Runtime:** Node.js + TypeScript
- **Framework:** Express
- **ORM:** Prisma (PostgreSQL)
- **Auth:** JWT
- **Validation:** Zod
- **Logging:** Winston
- **Docs:** Swagger UI at `/api/docs`
- **Testing:** Jest + Supertest + jest-openapi

## Setup

```bash
npm install
cp .env.example .env   # fill in DATABASE_URL, JWT_SECRET, DATABASE_URL_TEST
npx prisma migrate dev
npx prisma db seed
npm run dev            # starts on port 5000
```

## Structure

```
src/
├── app.ts                  # Express setup, Swagger
├── server.ts               # Entry point
├── db/prisma.ts            # Prisma client
├── shared/
│   ├── config/env.ts
│   ├── constants/index.ts  # Roles, status enums, error messages
│   ├── middleware/         # authJwt, errorHandler, validate
│   └── utils/              # logger, response, crypto
├── modules/
│   ├── superadmin/         # routes, controller, service, repository, validation, swagger, test
│   ├── vendor/             # routes, controller, service, repository, validation, swagger, test
│   └── student/            # routes, controller, service, repository, validation, swagger, test
└── tests/                  # globalSetup, globalTeardown, setupEnv, testPrisma
```

## API Endpoints

| Method | Path | Auth |
|--------|------|------|
| POST | `/api/super-admin/login` | — |
| GET | `/api/super-admin/vendors` | SUPER_ADMIN |
| GET | `/api/super-admin/stats` | SUPER_ADMIN |
| POST | `/api/super-admin/vendors/:id/approve` | SUPER_ADMIN |
| POST | `/api/super-admin/vendors/:id/reject` | SUPER_ADMIN |
| POST | `/api/vendor/register` | — |
| POST | `/api/vendor/login` | — |
| GET | `/api/vendor/profile` | VENDOR |
| POST | `/api/student/register` | — |
| POST | `/api/student/login` | — |
| GET | `/api/student/profile` | STUDENT |

## Scripts

```bash
npm run dev    # nodemon + ts-node
npm run lint   # ESLint
npm test       # Jest integration tests
```

## Testing

Tests run against a separate `learn2drive_test` database. Add to `.env`:

```
DATABASE_URL_TEST="postgresql://user:password@localhost:5432/learn2drive_test"
```

```bash
npm test
```

- Migrations are applied automatically before tests run
- DB is cleaned up after every run
- Responses are validated against the Swagger spec via `jest-openapi`

### Test Coverage (22 tests)

| Module | Tests |
|--------|-------|
| superadmin | login, invalid credentials, validation, vendors list, stats, approve, reject |
| vendor | register, duplicate email, login blocked (PENDING), login (ACTIVE), wrong password, profile |
| student | register, duplicate email, invalid vendorId, login, wrong password, profile |

## Pre-commit Hooks

Husky runs on every commit:
1. ESLint — no errors allowed
2. `tsc --noEmit` — TypeScript must be clean
3. `npm test` — all tests must pass
