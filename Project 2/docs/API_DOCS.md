# REST API Documentation — PulseHR HRMS

Base URL: `http://localhost:5000/api`

All protected endpoints expect the JWT token in the header:
```http
Authorization: Bearer <jwt_token>
```

---

## Health
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Server status and active MongoDB mode (`external` or `in-memory`) |

## Authentication (`/api/auth`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Register a new employee account (always assigned `employee` role) |
| `POST` | `/auth/login` | Public | Authenticate user and receive JWT token |
| `GET` | `/auth/me` | Protected | Fetch currently logged-in user + linked employee profile |
| `PUT` | `/auth/change-password` | Protected | Change account password |
| `POST` | `/auth/forgot-password` | Public | Generate password reset token (30-min expiry) |
| `POST` | `/auth/reset-password/:token` | Public | Reset password using valid token |

## Employees (`/api/employees`)
| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/employees` | All (scoped) | List employees with `search`, `department`, `status`, `page`, `limit` |
| `GET` | `/employees/export/excel` | `admin` | Download all employees as `.xlsx` Excel workbook |
| `GET` | `/employees/:id` | All (scoped) | Full employee profile + recent attendance, leaves & payroll |
| `POST` | `/employees` | `admin` | Create employee and auto-provision login user |
| `PUT` | `/employees/:id` | `admin`, self (contact only) | Update employee details, salary, or contact info |
| `DELETE` | `/employees/:id` | `admin` | Delete employee and cascade cleanup related records |

## Departments (`/api/departments`)
| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/departments` | All | List all departments with employee & active counts |
| `GET` | `/departments/:id` | All | Department details + department-wise employee roster |
| `POST` | `/departments` | `admin` | Create department |
| `PUT` | `/departments/:id` | `admin` | Update department details or assigned manager |
| `DELETE` | `/departments/:id` | `admin` | Delete empty department (blocks if employees assigned) |

## Attendance (`/api/attendance`)
| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/attendance/today` | All | Logged-in employee's attendance record for today |
| `POST` | `/attendance/checkin` | All | Record check-in timestamp & compute `Present`/`Late` |
| `POST` | `/attendance/checkout` | All | Record check-out timestamp & compute `workingHours` |
| `GET` | `/attendance` | All (scoped) | Attendance history filtered by `month`, `year`, `date`, `status` |
| `GET` | `/attendance/report` | All (scoped) | Monthly aggregated attendance summary report |
| `POST` | `/attendance/mark` | `admin` | Manually mark/correct an attendance record |

## Leaves (`/api/leaves`)
| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/leaves/balance` | All | Fetch Casual, Sick, Earned leave balances |
| `GET` | `/leaves` | All (scoped) | List leave requests filtered by `status`, `leaveType` |
| `POST` | `/leaves` | All | Apply for leave (validates dates & remaining balance) |
| `PUT` | `/leaves/:id/status` | `admin`, `manager` | Approve or reject leave (auto-deducts balance & notifies employee) |
| `DELETE` | `/leaves/:id` | Owner (`Pending`) / `admin` | Cancel pending leave request |

## Payroll (`/api/payroll`)
| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/payroll` | All (own for non-admin) | List payroll history filtered by `month`, `year`, `status` |
| `GET` | `/payroll/:id` | `admin` / owner | Single payroll record details |
| `GET` | `/payroll/:id/slip` | `admin` / owner | Download formatted **PDF salary slip** |
| `POST` | `/payroll` | `admin` | Create or update payroll entry for one employee |
| `POST` | `/payroll/generate-monthly` | `admin` | Bulk-generate payroll for all active employees |
| `PUT` | `/payroll/:id/status` | `admin` | Update status (`Draft`, `Processed`, `Paid`) & notify employee |

## Dashboard & Notifications
| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/dashboard/summary` | All | KPIs, department breakdown, 7-day trend, payroll summary, self snapshot |
| `GET` | `/notifications` | All | Latest 30 notifications & unread count |
| `PUT` | `/notifications/:id/read` | All | Mark single notification as read |
| `PUT` | `/notifications/read-all` | All | Mark all notifications as read |

---

## Standard Response Format
Success:
```json
{ "success": true, "message": "...", "data": { ... } }
```
Error:
```json
{ "success": false, "message": "Human-readable error message" }
```
