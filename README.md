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

## Setup

```bash
npm install
cp .env.example .env   # fill in DATABASE_URL and JWT_SECRET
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
└── modules/
    ├── superadmin/         # routes, controller, service, repository, validation, swagger
    ├── admin/
    └── student/
```

## API Endpoints

| Method | Path | Auth |
|--------|------|------|
| POST | `/api/super-admin/login` | — |
| GET | `/api/super-admin/vendors` | SUPER_ADMIN |
| GET | `/api/super-admin/stats` | SUPER_ADMIN |
| POST | `/api/super-admin/vendors/:id/approve` | SUPER_ADMIN |
| POST | `/api/super-admin/vendors/:id/reject` | SUPER_ADMIN |
| POST | `/api/admin/register` | — |
| POST | `/api/admin/login` | — |
| GET | `/api/admin/profile` | ADMIN |
| POST | `/api/student/register` | — |
| POST | `/api/student/login` | — |
| GET | `/api/student/profile` | STUDENT |

## Scripts

```bash
npm run dev    # nodemon + ts-node
npm run lint   # ESLint
```
