# Database Schema & ER Diagram — PulseHR HRMS

## Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    USERS ||--o| EMPLOYEES : "linked to"
    DEPARTMENTS ||--o{ EMPLOYEES : "contains"
    DEPARTMENTS }o--o| EMPLOYEES : "managed by"
    EMPLOYEES ||--o{ EMPLOYEES : "reports to"
    EMPLOYEES ||--o{ ATTENDANCE : "logs"
    EMPLOYEES ||--o{ LEAVES : "requests"
    USERS ||--o{ LEAVES : "reviews"
    EMPLOYEES ||--o{ PAYROLL : "receives"
    USERS ||--o{ PAYROLL : "generates"
    USERS ||--o{ NOTIFICATIONS : "notified"

    USERS {
        ObjectId _id PK
        string name
        string email UK
        string password "bcrypt hash (select: false)"
        string role "admin | manager | employee"
        string accountStatus "Active | Inactive"
        ObjectId employee FK
        string resetPasswordToken
        Date resetPasswordExpires
        Date lastLoginAt
    }

    DEPARTMENTS {
        ObjectId _id PK
        string name UK
        string code UK
        string description
        ObjectId manager FK
        boolean isActive
    }

    EMPLOYEES {
        ObjectId _id PK
        string employeeId UK
        ObjectId user FK
        string name
        string email UK
        string phone
        string address
        Date dateOfBirth
        ObjectId department FK
        string designation
        ObjectId manager FK
        Date joiningDate
        object salary "basic, hra, da, otherAllowance, pf, tax, otherDeduction"
        object leaveBalance "casual, sick, earned"
        string status "Active | Inactive"
    }

    ATTENDANCE {
        ObjectId _id PK
        ObjectId employee FK
        string date "YYYY-MM-DD (unique per employee)"
        Date checkIn
        Date checkOut
        number workingHours
        string status "Present | Late | Half-Day | Absent | On Leave"
        string notes
    }

    LEAVES {
        ObjectId _id PK
        ObjectId employee FK
        string leaveType "Casual | Sick | Earned"
        Date startDate
        Date endDate
        number days
        string reason
        string status "Pending | Approved | Rejected"
        ObjectId reviewedBy FK
        Date reviewedAt
        string reviewComment
    }

    PAYROLL {
        ObjectId _id PK
        ObjectId employee FK
        number month "1-12"
        number year
        string payPeriodLabel
        number basicSalary
        object allowances "hra, da, other"
        object deductions "pf, tax, other"
        number grossPay
        number totalDeductions
        number netPay
        number presentDays
        number leaveDays
        string status "Draft | Processed | Paid"
        Date paidAt
        ObjectId generatedBy FK
    }

    NOTIFICATIONS {
        ObjectId _id PK
        ObjectId recipient FK
        string title
        string message
        string type "info | leave | payroll | attendance | system"
        string link
        boolean isRead
    }
```

## Indexes & Constraints
- `users.email` — unique index, lowercased
- `departments.name`, `departments.code` — unique indexes
- `employees.employeeId`, `employees.email` — unique indexes + text index across `name`, `email`, `employeeId`, `designation`
- `attendance` — compound unique index `{ employee: 1, date: 1 }` preventing duplicate check-ins on the same day
- `payroll` — compound unique index `{ employee: 1, month: 1, year: 1 }` preventing duplicate salary slips per period
- `notifications` — compound index `{ recipient: 1, isRead: 1, createdAt: -1 }` for fast bell dropdown queries
