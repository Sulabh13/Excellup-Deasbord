# Excellup Coaching & Online Learning Platform — System Architecture & Production Guide

## 1. System Overview

Excellup is a full-stack MERN platform combining **Coaching Institute Operations** (students, teachers, batches, courses, attendance, study materials, fee ledger, expenses/income, reporting) with an **Online Learning Management System (LMS)** (video courses, modules, lectures, progress tracking, assignments, grading) and a **Timed MCQ Examination Engine** across three isolated role portals:

- **Administrator Portal (`/admin`)**: Institute-wide governance, user/batch/course provisioning, attendance & exam oversight, LMS curriculum management, full financial ledger (fee structures, installments, collections, receipts, expenses, P&L reports), announcements, and security audit logs.
- **Teacher Portal (`/teacher`)**: Assigned batch rosters, daily attendance marking & exports, study material uploads, online course & module/lecture management, assignment creation & grading, MCQ test authoring & analytics, and targeted announcements.
- **Student Portal (`/student`)**: Personal dashboard, batch & classmate view, attendance calendar, study materials, LMS video player with progress resume & free-course discovery, assignment submissions & grades, timed MCQ exam runner with auto-save/auto-submit, test result history & answer-key review, fee schedule & printable receipts, and in-app notifications.

---

## 2. Backend Architecture (`server/`)

### Entry & Middleware Pipeline (`server/app.js`, `server/server.js`)
1. `trust proxy` enabled for reverse proxies (Vercel / Render).
2. `helmet` security headers (`crossOriginResourcePolicy: "cross-origin"`).
3. Origin-validated `cors` with credentials (`CLIENT_URL`, localhost, `*.vercel.app`).
4. `express.json` / `express.urlencoded` (10 MB limit) followed by `sanitizeInput` (`server/middleware/sanitize.js`) stripping `$`-prefixed and dotted keys against NoSQL injection.
5. Health check at `GET /api/health` (verifies MongoDB connectivity).
6. Database connection guard middleware (`server/config/db.js` with cached connection pooling).
7. Tiered rate limiting: strict `authLimiter` on `/api/auth` and general `apiLimiter` on `/api/*`.
8. Centralized error handler (`server/middleware/errorHandler.js`) handling Mongoose `CastError`, duplicate keys (`11000`), `ValidationError`, DB unavailability (`503`), and JWT errors.

### API Route Groups
- `/api/auth` (`server/routes/authRoutes.js`): Login (email or `studentId`), logout, `getMe`, admin-only user registration (`authorize('admin')`), forgot/reset password, change password.
- `/api/users` (`server/routes/userRoutes.js`): Self profile update (`PUT /api/users/profile`), avatar upload (`PUT /api/users/avatar`), admin user management (`GET/PUT/DELETE /api/users`).
- `/api/students` (`server/routes/studentRoutes.js`) & `/api/teachers` (`server/routes/teacherRoutes.js`): Profile CRUD, batch assignment (`POST /api/teachers/:id/assign-batch`), attendance summary, test history.
- `/api/courses`, `/api/subjects`, `/api/batches`: Academic catalog and batch roster enrollment (`POST /api/batches/:id/enroll`, `DELETE /api/batches/:id/students/:studentId`).
- `/api/attendance` & `/api/reports`: Batch attendance marking, calendar view, CSV & Excel (`ExcelJS`) exports, scoped to teacher-assigned batches.
- `/api/materials` (`server/routes/materialRoutes.js`): Multer disk/Cloudinary material upload, batch-scoped access, and file cleanup on delete.
- `/api/tests`, `/api/questions`, `/api/test-attempts`: Test creation (single/multi-batch assignment), bulk question import via CSV (`papaparse`), Excel (`exceljs`), and plain-text blocks (`.txt`), batch-verified attempt start, auto-save, server-side scoring with negative marking, deadline enforcement, and result-publication gating.
- `/api/lms` (`server/routes/lmsRoutes.js`): Online courses, categories, modules, video lectures, lecture progress tracking, assignments, and submission evaluation.
- `/api/finance` (`server/routes/financeRoutes.js`): Multi-branch finance (`Coaching`, `Online Learning`, `Guest Lecture`, `Client Project`, `Video Media`, `Others`), `BranchProject` receivables & milestone payments, bank-style Passbook Ledger (`GET /api/finance/ledger`), fee structures, student fee & installment schedules, payment collection with collision-safe receipt numbers (`EXC-REC-YYYY-NNNN`), automatic `IncomeTransaction` sync, branch-scoped expenses, financial dashboard, and CSV reports.
- `/api/doubts` (`server/routes/doubtRoutes.js`): Student-to-teacher doubt/query messaging, teacher reply notifications, and status lifecycle (`open` -> `replied` -> `resolved`).
- `/api/announcements`, `/api/notifications`, `/api/audit-logs`, `/api/dashboard`: Targeted announcements (`$and` role + expiry + batch filters), in-app notifications (`server/utils/notify.js`), admin activity audit logs, and role-specific dashboard aggregations.

---

## 3. Database Schema & Relationships (`server/models/`)

- **Identity & Profiles**: `User` (`role`: `admin | teacher | student`, unique `email`, sparse unique `studentId`) ↔ 1:1 `StudentProfile` (`course`, `batch`, `learningMode`: `offline | online | hybrid`) / `TeacherProfile` (`subjects[]`, `assignedBatches[]`, `salary`, `salaryType`).
- **Academic Structure**: `Course` (`deliveryMode`) ← 1:N `Subject` & 1:N `Batch` (`teacher` → `User`, `scheduleDays[]`, `startTimeSlot`, `endTimeSlot`). `Enrollment` joins `User` (student) ↔ `Batch` with unique `{ student, batch }` index.
- **Attendance & Materials**: `Attendance` unique `{ student, batch, date }`; `StudyMaterial` (`batch`, `subject`, `uploadedBy`).
- **Assessments**: `MCQTest` (`batch`, `batches[]`, `subject`, `createdBy`) ← 1:N `Question` ← `TestAttempt` (`test`, `student`, server-evaluated `answers[]`).
- **LMS**: `CourseCategory` ← `OnlineCourse` (`teacher`, `assignedBatches[]`, `enrolledStudents[]`) ← `CourseModule` ← `VideoLecture` ← `LectureProgress` (unique `{ student, lecture }`); `Assignment` ← `AssignmentSubmission` (unique `{ assignment, student }`).
- **Finance**: `Course` ← 1:1 `FeeStructure`; `StudentFee` (unique `{ student, course }`, embedded `installmentSchedule[]`) ← 1:N `FeePayment` (`receiptNumber`) → `IncomeTransaction`; `BranchProject` (`branch`, `agreedAmount`, `receivedAmount`, `pendingAmount`, `status`) → `IncomeTransaction`; `Expense` (`branch`).
- **Governance & Comms**: `Announcement`, `Notification`, `DoubtQuery`, `ActivityLog`.

---

## 4. Security Controls

- **Authentication**: `bcryptjs` (cost 12) exact case-sensitive password verification, signed JWT (`JWT_SECRET`, `JWT_EXPIRE`) sent via HTTP-only `strict` cookie and `Authorization: Bearer` header.
- **RBAC & Object-Level Ownership**:
  - `protect` + `authorize(...roles)` on every protected route (including admin-only `/api/auth/register`).
  - Helpers in `server/utils/security.js` (`isTeacherAssignedToBatch`, `isStudentEnrolledInBatch`, `hasCourseAccess`, `escapeRegex`, `sanitizeObject`) enforce tenant/batch/course ownership across tests, questions, attempts, attendance, reports, LMS courses/lectures/assignments, announcements, and fee receipts.
  - Exam integrity: `options.isCorrect` and `explanation` are stripped before sending questions to students (`sanitizeForStudent`), answers are graded server-side, and per-question correctness is withheld until `isResultPublished` is enabled.
  - LMS monetization integrity: Students may only self-enroll in published `Free` (`price === 0`) courses; `Paid` courses require admin enrollment.
  - Finance integrity: Overpayment beyond `remainingBalance` and discounts exceeding `totalCourseFees` are rejected; receipt endpoints enforce student ownership.

---

## 5. Frontend Architecture (`client/`)

- **Routing & Code Splitting (`client/src/App.jsx`)**: Wrapped in `ErrorBoundary`, using `ProtectedRoute`/`PublicRoute` guards (`client/src/routes/ProtectedRoute.jsx`) and `React.lazy` + `Suspense` route-level code splitting across Admin, Teacher, and Student portals.
- **Shared Services & State**: `client/src/services/api.js` (Axios instance with token attachment and 401 redirect guard), `services/index.js`, `services/lmsService.js`, `services/financeService.js`, and `context/AuthContext.jsx`.
- **UI Components (`client/src/components/ui/`)**: `NotificationBell`, `ErrorBoundary`, `Modal`, `ConfirmDialog`, `Pagination`, `SearchInput`, `StatsCard`, `Badge`, `EmptyState`, `LoadingSkeleton`, `FileUpload`, and `FeeReceiptModal`.

---

## 6. Verification & Deployment Checklist

### Automated Checks
- Backend tests: `cd server && npm test` (`node --test tests/*.test.js`)
- Frontend lint: `cd client && npm run lint` (`oxlint`)
- Frontend production build: `cd client && npm run build` (`vite build`)

### Environment Variables
- **Server (`server/.env`)**: `MONGO_URI`, `JWT_SECRET` (long random secret), `JWT_EXPIRE`, `CLIENT_URL`, `NODE_ENV=production`, `PORT`, plus optional `CLOUDINARY_*` and `SMTP_*`.
- **Client (`client/.env`)**: `VITE_API_URL` pointing to the deployed `/api` base URL (SPA fallback configured in `vercel.json` and `client/vercel.json`).
