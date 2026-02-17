# Learn2Drive Academy - Backend

**Node.js + Express + TypeScript + Prisma + PostgreSQL**

Multi-tenant SaaS platform for driving schools - Backend API.

---

## 🚀 Quick Start

```bash
npm install
npm run dev
```

Backend runs on: **http://localhost:5000**

---

## 📁 Structure

```
backend/
├── lib/            # Utilities (prisma, auth, validation)
├── middleware/     # Auth & tenant middleware
├── routes/         # API routes
├── prisma/         # Database schema & migrations
├── data/           # Mock data (legacy)
├── types/          # TypeScript types
└── index.ts        # Express server
```

---

## 🛠️ Tech Stack

- Node.js 22
- Express 5
- TypeScript 5.9
- Prisma 5 (ORM)
- PostgreSQL 16
- JWT + bcrypt
- Zod validation
- CORS enabled

---

## 📝 Available Scripts

```bash
npm run dev              # Start development server
npm run build            # Build TypeScript
npm start                # Start production server
npm run seed             # Seed database
npx prisma studio        # Open Prisma Studio
npx prisma migrate dev   # Run migrations
```

---

## 🗄️ Database

**PostgreSQL in Docker:**
```
Host: localhost:5432
Database: learn2drive_saas
User: admin
Password: admin123
```

**Connection String:**
```
postgresql://admin:admin123@localhost:5432/learn2drive_saas
```

---

## 🔑 Test Credentials

**Super Admin:**
```
Email: superadmin@learn2drive.com
Password: admin123
```

---

## 🔗 API Endpoints

### Super Admin
- `POST /api/super-admin/login`
- `GET /api/super-admin/schools`
- `GET /api/super-admin/stats`
- `POST /api/super-admin/schools/:id/approve`
- `POST /api/super-admin/schools/:id/reject`

### Admin
- `POST /api/admin/register` - School registration (creates tenant)
- `POST /api/admin/login` - Admin login with tenant validation
- `GET /api/admin/profile` - Get admin profile (protected)

### Student
- `POST /api/student/register` - Student self-registration
- `POST /api/student/login` - Student login
- `GET /api/student/profile` - Get student profile (protected)

---

## 🧪 Test API

```bash
# Admin Registration
curl -X POST http://localhost:5000/api/admin/register \
  -H "Content-Type: application/json" \
  -d '{
    "schoolName": "Test Driving School",
    "schoolEmail": "school@test.com",
    "schoolPhone": "1234567890",
    "schoolAddress": "123 Main St",
    "adminName": "John Doe",
    "adminEmail": "admin@test.com",
    "adminPhone": "9876543210",
    "password": "Test1234"
  }'

# Super Admin Login
curl -X POST http://localhost:5000/api/super-admin/login \
  -H "Content-Type: application/json" \
  -d '{"email":"superadmin@learn2drive.com","password":"admin123"}'
```

---

## 🔒 Security Features

✅ JWT authentication (7-day expiry)  
✅ Password hashing with bcrypt (10 rounds)  
✅ Zod validation for all inputs  
✅ Multi-tenant isolation (tenantId)  
✅ Role-based access control  
✅ Atomic transactions for data integrity  

---

**Last Updated:** February 17, 2026
