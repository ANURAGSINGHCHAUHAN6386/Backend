# PulseHR — Human Resource Management System (MERN Stack)

A full-stack **Human Resource Management System (HRMS)** built with **MongoDB, Express.js, React.js, and Node.js** featuring JWT authentication, bcrypt password hashing, Role-Based Access Control (Admin/HR, Manager, Employee), Chart.js analytics, downloadable PDF salary slips, Excel employee export, and real-time notifications via Socket.IO.

---

## Features Implemented

### Core Modules
1. **Authentication & Authorization** — Login, self-service registration, JWT auth, bcrypt hashing, role-based access control (`admin`, `manager`, `employee`), change password, and forgot/reset password flow (bonus).
2. **Employee Management** — Full CRUD, search & filter (name, email, ID, department, status), detailed profile view, department/designation/manager assignment, active/inactive status.
3. **Department Management** — Create, update, delete departments, assign department managers, and view employees department-wise.
4. **Attendance Management** — Daily check-in/check-out, server-side working hours & status calculation (`Present`, `Late`, `Half-Day`, `Absent`), filterable daily log, and monthly summary report.
5. **Leave Management** — Apply for Casual, Sick, or Earned leave; balance tracking; approve/reject workflow with reviewer notes; automatic balance deduction; pending request cancellation.
6. **Payroll Management** — Employee salary structure (Basic, HRA, DA, allowances, PF, tax, deductions), server-side gross/net pay calculation, bulk monthly payroll generation, status workflow (`Draft` → `Processed` → `Paid`), payroll history, and **PDF salary slip download**.
7. **Dashboard & Reports** — Role-aware KPIs, department-wise headcount doughnut chart, 7-day attendance stacked bar chart, pending leave approvals queue, monthly payroll summary, and self-service check-in widget.

### Bonus Features Included
- **PDF salary slip generation** (`pdfkit` streaming download)
- **Export employee data to Excel** (`.xlsx` via `exceljs`)
- **Interactive charts using Chart.js** (`react-chartjs-2`)
- **Real-time notifications using Socket.IO**
- **Forgot / Reset Password flow**

---

## Demo Accounts (Pre-Seeded)

| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| **Admin / HR** | `admin@hrms.com` | `Password@123` | Full access to employees, departments, attendance, leaves, payroll, Excel/PDF exports |
| **Manager** | `manager@hrms.com` | `Password@123` | View IT team, approve/reject team leave requests, own attendance & slips |
| **Employee** | `employee@hrms.com` | `Password@123` | Own profile, check-in/out, apply for leave, view own attendance & salary slips |

---

## Tech Stack

- **Frontend**: React 18, Vite, React Router v6, Axios, Tailwind CSS, Chart.js, Lucide Icons, React Hot Toast, Socket.IO Client
- **Backend**: Node.js, Express.js, Mongoose, JWT, bcryptjs, express-validator, Helmet, CORS, Morgan, PDFKit, ExcelJS, Socket.IO
- **Database**: MongoDB (supports MongoDB Atlas / local `mongod` via `MONGODB_URI`, plus automatic embedded `mongodb-memory-server` fallback for zero-setup demos)

---

## Project Structure

```text
Project 2/
├── package.json              # Root scripts (run server + client together)
├── docs/
│   ├── API_DOCS.md           # Full REST API documentation
│   └── ER_DIAGRAM.md         # Mermaid ER diagram & schema reference
├── server/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── config/db.js      # Mongoose + optional in-memory MongoDB fallback
│       ├── middleware/       # JWT auth, RBAC authorize, validation & errors
│       ├── models/           # 7 Mongoose collections
│       ├── routes/           # REST API endpoints
│       ├── seed/seed.js      # Realistic demo data seeder
│       ├── utils/            # Socket.IO, helpers, PDF salary slip generator
│       └── server.js         # Express + HTTP + Socket.IO entrypoint
└── client/
    ├── .env.example
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── components/       # Layout, Sidebar, Notifications, UI primitives
        ├── context/          # AuthContext + Socket.IO real-time hook
        ├── pages/            # Login, Register, Dashboard, Employees, etc.
        ├── services/api.js   # Axios instance + JWT interceptor + blob download
        └── utils/format.js   # Currency, date, time, initials helpers
```

---

## Getting Started

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment Variables
Copy the example env files (already pre-created for local demo mode):
- `server/.env` — Set `MONGO_URI` to your MongoDB Atlas or local MongoDB URL and `USE_MEMORY_DB=false` (`MONGO_DB_NAME=hrms`).
- `client/.env` — Defaults to `VITE_API_URL=http://localhost:5000/api` and `VITE_SOCKET_URL=http://localhost:5000`.

### 3. Run Both Backend & Frontend
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000`
- Health check: `http://localhost:5000/api/health`

### 4. Manual Seed (When Using External MongoDB)
```bash
npm run seed
```

---

## Deployment Checklist
- **Database**: Create a free cluster on MongoDB Atlas and copy the connection string into `MONGODB_URI`.
- **Backend (Render / Railway)**: Deploy `server/` with start command `npm start`, `NODE_ENV=production`, `USE_MEMORY_DB=false`, `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL`.
- **Frontend (Vercel / Netlify)**: Deploy `client/` with build command `npm run build`, output directory `dist`, `VITE_API_URL`, and `VITE_SOCKET_URL` pointing to your deployed backend URL.

---

## Submission Documents
- [Database Schema & ER Diagram](docs/ER_DIAGRAM.md)
- [REST API Documentation](docs/API_DOCS.md)
