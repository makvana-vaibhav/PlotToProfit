# PlotToProfit – Project Submission

| | | |
|---|---|---|
| **Project Title** | : | PlotToProfit – Builder Project Management System |
| **Guide Name** | : | Prof. Akash N. Siddhpura |
| **Leader Name** | : | Vaibhav Makvana (24020201105) |
| **Member 1 Name** | : | Riya Bharadia (24020201016) |
| **Member 2 Name** | : | Gunja Desai (24020201040) |
| **Member 3 Name** | : | Sujal Domadiya (24020201046) |

---

## ABSTRACT

PlotToProfit is a Builder Project Management System designed for small and mid-size builders who buy land, build row houses, flats and shops, and sell them to buyers. Today most builders keep the accounts of a project on paper or in Excel: what the land cost, how much cement and how many bricks were bought, what each worker was paid and is still owed, and what each house was sold for. Because the records are scattered, the builder cannot easily tell what each house or shop actually cost and how much profit it made.

The proposed system replaces this paperwork with one digital platform that follows a project from start to finish. It records the project and its land, the row houses, flats and shops to be sold, material purchases, other expenses such as finishing work, transport and approvals, daily worker attendance with advances and wage payments, and the sale of every unit to a buyer along with the money received. From these records it automatically calculates the balance owed to each worker, the balance due from each buyer, the total cost of the project, and the cost and profit of every unit.

PlotToProfit includes role-based access for the Builder (Owner) and Site Supervisors. The builder manages projects, units, sales and reports, and sees every cost and profit. Supervisors mark worker attendance and enter material purchases and expenses for their assigned project.

The system is developed as a web application using ASP.NET Core and SQL Server. It can serve as a foundation for future features such as supplier accounts, estimate-against-actual comparison, buyer payment plans with reminders, a buyer login, and SMS/WhatsApp alerts.

---

## FUNCTIONALITY

### 1. Builder (Owner) Functionalities

- **User Management:** Create supervisor accounts for a project, activate/deactivate users and reset passwords.
- **Project Management:** Add a project with its type (row houses, residential complex, commercial building, or commercial and residential), location, start date and status, together with the land details: land owner, area, purchase price and date.
- **Unit Management:** Add the row houses, flats and shops of a project with unit number, wing, floor and size (shown in both square feet and square yards), and see which are available, booked or sold.
- **Material Management:** Maintain the list of materials (cement, bricks, sand, tiles, POP, bathroom fittings and so on) with their measuring unit.
- **Worker Management:** Add workers with skill and daily wage.
- **Wage Management:** View wages calculated automatically from attendance and advances, see the balance owed to each worker, and record advances and wage payments.
- **Sales Management:** Record the sale of a unit with buyer details and price, record every payment received from the buyer, and see the balance still due.
- **Reports:** View the cost of each project and of each unit by group (land, materials, labour, other), the profit on each sold unit, material purchased, worker dues and buyer dues.

### 2. Site Supervisor Functionalities

- **Login & Profile:** Log in securely and change password.
- **Project Overview:** View the assigned project with its units and workers.
- **Attendance Management:** Mark daily attendance of workers as Present, Half Day or Absent.
- **Material Purchase Entry:** Record materials bought with quantity, rate and supplier, for the whole project or for one particular unit.
- **Expense Entry:** Record other expenses such as finishing work, transport and electricity, for the whole project or for one particular unit.
- **Advance Management:** Record advances given to workers.

---

## Database Design – Data Dictionary

### 1. Projects

| Sr. No. | Column Name | Datatype (Size) | Constraint |
|---|---|---|---|
| 1 | ProjectId | INT | PK, Identity |
| 2 | ProjectName | NVARCHAR(150) | NOT NULL, UNIQUE |
| 3 | ProjectType | NVARCHAR(30) | CHECK (Row Houses / Residential Complex / Commercial Building / Commercial + Residential) |
| 4 | Location | NVARCHAR(300) | NULL |
| 5 | LandOwnerName | NVARCHAR(150) | NULL |
| 6 | LandAreaSqYd | DECIMAL(12,2) | NULL |
| 7 | LandPrice | DECIMAL(12,2) | NOT NULL, Default (0) |
| 8 | LandPurchaseDate | DATE | NULL |
| 9 | StartDate | DATE | NULL |
| 10 | Status | NVARCHAR(20) | CHECK (Planning / Under Construction / Completed) |
| 11 | CreatedAt | DATETIME2 | Default |

### 2. Users

| Sr. No. | Column Name | Datatype (Size) | Constraint |
|---|---|---|---|
| 1 | UserId | INT | PK, Identity |
| 2 | FullName | NVARCHAR(100) | NOT NULL |
| 3 | PhoneNumber | NVARCHAR(15) | NOT NULL, UNIQUE |
| 4 | PasswordHash | NVARCHAR(255) | NOT NULL |
| 5 | Role | NVARCHAR(20) | CHECK (Builder / Supervisor) |
| 6 | ProjectId | INT | NULL, FK → Projects.ProjectId |
| 7 | IsActive | BIT | Default (1) |
| 8 | CreatedAt | DATETIME2 | Default |

### 3. Units

| Sr. No. | Column Name | Datatype (Size) | Constraint |
|---|---|---|---|
| 1 | UnitId | INT | PK, Identity |
| 2 | ProjectId | INT | FK → Projects.ProjectId |
| 3 | UnitNumber | NVARCHAR(20) | NOT NULL, UNIQUE (ProjectId, UnitNumber) |
| 4 | UnitType | NVARCHAR(10) | CHECK (Row House / Flat / Shop / Office) |
| 5 | Wing | NVARCHAR(20) | NULL |
| 6 | FloorNumber | INT | NULL |
| 7 | AreaSqFt | DECIMAL(10,2) | NOT NULL |
| 8 | Status | NVARCHAR(10) | CHECK (Available / Booked / Sold), Default (Available) |
| 9 | CreatedAt | DATETIME2 | Default |

### 4. Materials

| Sr. No. | Column Name | Datatype (Size) | Constraint |
|---|---|---|---|
| 1 | MaterialId | INT | PK, Identity |
| 2 | MaterialName | NVARCHAR(100) | NOT NULL, UNIQUE |
| 3 | MeasureUnit | NVARCHAR(15) | NOT NULL |
| 4 | CreatedAt | DATETIME2 | Default |

### 5. MaterialPurchases

| Sr. No. | Column Name | Datatype (Size) | Constraint |
|---|---|---|---|
| 1 | PurchaseId | INT | PK, Identity |
| 2 | ProjectId | INT | FK → Projects.ProjectId |
| 3 | UnitId | INT | NULL, FK → Units.UnitId |
| 4 | MaterialId | INT | FK → Materials.MaterialId |
| 5 | PurchaseDate | DATE | NOT NULL |
| 6 | Quantity | DECIMAL(10,2) | NOT NULL |
| 7 | Rate | DECIMAL(10,2) | NOT NULL |
| 8 | Amount | DECIMAL(12,2) | Computed (Quantity × Rate) |
| 9 | SupplierName | NVARCHAR(150) | NULL |
| 10 | Notes | NVARCHAR(255) | NULL |
| 11 | CreatedAt | DATETIME2 | Default |

### 6. Expenses

| Sr. No. | Column Name | Datatype (Size) | Constraint |
|---|---|---|---|
| 1 | ExpenseId | INT | PK, Identity |
| 2 | ProjectId | INT | FK → Projects.ProjectId |
| 3 | UnitId | INT | NULL, FK → Units.UnitId |
| 4 | ExpenseDate | DATE | NOT NULL |
| 5 | Category | NVARCHAR(30) | CHECK (Land Charges / Finishing Work / Labour Contract / Transport / Electricity & Water / Approvals / Other) |
| 6 | Description | NVARCHAR(255) | NOT NULL |
| 7 | Amount | DECIMAL(12,2) | NOT NULL |
| 8 | PaidTo | NVARCHAR(150) | NULL |
| 9 | CreatedAt | DATETIME2 | Default |

### 7. Workers

| Sr. No. | Column Name | Datatype (Size) | Constraint |
|---|---|---|---|
| 1 | WorkerId | INT | PK, Identity |
| 2 | FullName | NVARCHAR(100) | NOT NULL |
| 3 | PhoneNumber | NVARCHAR(15) | NULL |
| 4 | Skill | NVARCHAR(30) | NOT NULL |
| 5 | DailyWage | DECIMAL(10,2) | NOT NULL |
| 6 | IsActive | BIT | Default (1) |
| 7 | CreatedAt | DATETIME2 | Default |

### 8. Attendance

| Sr. No. | Column Name | Datatype (Size) | Constraint |
|---|---|---|---|
| 1 | AttendanceId | INT | PK, Identity |
| 2 | WorkerId | INT | FK → Workers.WorkerId |
| 3 | ProjectId | INT | FK → Projects.ProjectId |
| 4 | AttendanceDate | DATE | NOT NULL, UNIQUE (WorkerId, AttendanceDate) |
| 5 | Status | NVARCHAR(10) | CHECK (Present / Half Day / Absent) |
| 6 | DailyWage | DECIMAL(10,2) | NOT NULL |
| 7 | WageEarned | DECIMAL(10,2) | Computed (Present = DailyWage, Half Day = DailyWage ÷ 2, Absent = 0) |
| 8 | CreatedAt | DATETIME2 | Default |

### 9. WorkerPayments

| Sr. No. | Column Name | Datatype (Size) | Constraint |
|---|---|---|---|
| 1 | PaymentId | INT | PK, Identity |
| 2 | WorkerId | INT | FK → Workers.WorkerId |
| 3 | PaymentDate | DATE | NOT NULL |
| 4 | PaymentType | NVARCHAR(10) | CHECK (Advance / Wage) |
| 5 | Amount | DECIMAL(10,2) | NOT NULL |
| 6 | Notes | NVARCHAR(255) | NULL |
| 7 | CreatedAt | DATETIME2 | Default |

### 10. Sales

| Sr. No. | Column Name | Datatype (Size) | Constraint |
|---|---|---|---|
| 1 | SaleId | INT | PK, Identity |
| 2 | UnitId | INT | FK → Units.UnitId, UNIQUE |
| 3 | BuyerName | NVARCHAR(150) | NOT NULL |
| 4 | BuyerPhone | NVARCHAR(15) | NOT NULL |
| 5 | BuyerAddress | NVARCHAR(300) | NULL |
| 6 | SaleDate | DATE | NOT NULL |
| 7 | SalePrice | DECIMAL(12,2) | NOT NULL |
| 8 | CreatedAt | DATETIME2 | Default |

### 11. SalePayments

| Sr. No. | Column Name | Datatype (Size) | Constraint |
|---|---|---|---|
| 1 | SalePaymentId | INT | PK, Identity |
| 2 | SaleId | INT | FK → Sales.SaleId |
| 3 | PaymentDate | DATE | NOT NULL |
| 4 | Amount | DECIMAL(12,2) | NOT NULL |
| 5 | PaymentMode | NVARCHAR(10) | CHECK (Cash / UPI / Bank / Cheque / Loan) |
| 6 | Notes | NVARCHAR(255) | NULL |
| 7 | CreatedAt | DATETIME2 | Default |
