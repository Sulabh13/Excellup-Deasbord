import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute, PublicRoute } from './routes/ProtectedRoute';
import ErrorBoundary from './components/ui/ErrorBoundary';

// Layouts (kept eager for instant shell render)
import AdminLayout from './layouts/AdminLayout';
import TeacherLayout from './layouts/TeacherLayout';
import StudentLayout from './layouts/StudentLayout';

// Auth Pages
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));

// Admin Core Pages
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const StudentsPage = lazy(() => import('./pages/admin/StudentsPage'));
const TeachersPage = lazy(() => import('./pages/admin/TeachersPage'));
const CoursesPage = lazy(() => import('./pages/admin/CoursesPage'));
const SubjectsPage = lazy(() => import('./pages/admin/SubjectsPage'));
const BatchesPage = lazy(() => import('./pages/admin/BatchesPage'));
const AttendancePage = lazy(() => import('./pages/admin/AttendancePage'));
const MaterialsPage = lazy(() => import('./pages/admin/MaterialsPage'));
const TestsPage = lazy(() => import('./pages/admin/TestsPage'));
const AdminCreateTestPage = lazy(() => import('./pages/admin/CreateTestPage'));
const QuestionsPage = lazy(() => import('./pages/admin/QuestionsPage'));
const AnnouncementsPage = lazy(() => import('./pages/admin/AnnouncementsPage'));
const ReportsPage = lazy(() => import('./pages/admin/ReportsPage'));
const SettingsPage = lazy(() => import('./pages/admin/SettingsPage'));

// Admin LMS Pages
const LmsDashboard = lazy(() => import('./pages/admin/lms/LmsDashboard'));
const AllCoursesPage = lazy(() => import('./pages/admin/lms/AllCoursesPage'));
const CourseDetailPage = lazy(() => import('./pages/admin/lms/CourseDetailPage'));
const CourseCategoriesPage = lazy(() => import('./pages/admin/lms/CourseCategoriesPage'));
const AssignmentsPage = lazy(() => import('./pages/admin/lms/AssignmentsPage'));

// Admin Finance Pages
const FinanceDashboard = lazy(() => import('./pages/admin/finance/FinanceDashboard'));
const BranchFinancePage = lazy(() => import('./pages/admin/finance/BranchFinancePage'));
const PassbookLedgerPage = lazy(() => import('./pages/admin/finance/PassbookLedgerPage'));
const StudentFeesPage = lazy(() => import('./pages/admin/finance/StudentFeesPage'));
const PaymentCollectionPage = lazy(() => import('./pages/admin/finance/PaymentCollectionPage'));
const PendingFeesPage = lazy(() => import('./pages/admin/finance/PendingFeesPage'));
const FeeStructurePage = lazy(() => import('./pages/admin/finance/FeeStructurePage'));
const ExpensesPage = lazy(() => import('./pages/admin/finance/ExpensesPage'));
const FinancialReportsPage = lazy(() => import('./pages/admin/finance/FinancialReportsPage'));

// Teacher Pages
const TeacherDashboard = lazy(() => import('./pages/teacher/TeacherDashboard'));
const TeacherBatchesPage = lazy(() => import('./pages/teacher/TeacherBatchesPage'));
const TeacherAttendancePage = lazy(() => import('./pages/teacher/TeacherAttendancePage'));
const TeacherDoubtsPage = lazy(() => import('./pages/teacher/TeacherDoubtsPage'));
const UploadNotesPage = lazy(() => import('./pages/teacher/UploadNotesPage'));
const CreateTestPage = lazy(() => import('./pages/teacher/CreateTestPage'));
const ManageTestsPage = lazy(() => import('./pages/teacher/ManageTestsPage'));
const StudentResultsPage = lazy(() => import('./pages/teacher/StudentResultsPage'));
const StudentListPage = lazy(() => import('./pages/teacher/StudentListPage'));
const TeacherProfilePage = lazy(() => import('./pages/teacher/TeacherProfilePage'));
const TeacherAnnouncementsPage = lazy(() => import('./pages/teacher/TeacherAnnouncementsPage'));
const TeacherOnlineCoursesPage = lazy(() => import('./pages/teacher/TeacherOnlineCoursesPage'));

// Student Pages
const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard'));
const StudentAttendancePage = lazy(() => import('./pages/student/StudentAttendancePage'));
const StudyNotesPage = lazy(() => import('./pages/student/StudyNotesPage'));
const OnlineTestsPage = lazy(() => import('./pages/student/OnlineTestsPage'));
const TestInstructionsPage = lazy(() => import('./pages/student/TestInstructionsPage'));
const TestAttemptPage = lazy(() => import('./pages/student/TestAttemptPage'));
const TestResultPage = lazy(() => import('./pages/student/TestResultPage'));
const StudentResultsHistoryPage = lazy(() => import('./pages/student/StudentResultsHistoryPage'));
const StudentProfilePage = lazy(() => import('./pages/student/StudentProfilePage'));
const StudentBatchPage = lazy(() => import('./pages/student/StudentBatchPage'));
const StudentAnnouncementsPage = lazy(() => import('./pages/student/AnnouncementsPage'));
const StudentLearningPage = lazy(() => import('./pages/student/StudentLearningPage'));
const StudentCoursePlayerPage = lazy(() => import('./pages/student/StudentCoursePlayerPage'));
const StudentAssignmentsPage = lazy(() => import('./pages/student/StudentAssignmentsPage'));
const StudentFeesViewPage = lazy(() => import('./pages/student/StudentFeesViewPage'));

const PageLoader = () => (
  <div className="min-h-[50vh] flex items-center justify-center">
    <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
  </div>
);

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: '#1f2937',
                color: '#f9fafb',
                borderRadius: '0.5rem',
                fontSize: '0.875rem',
              },
              success: { iconTheme: { primary: '#7C3AED', secondary: '#fff' } },
              error: { iconTheme: { primary: '#ef4444', secondary: '#fff' } },
            }}
          />
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Root redirect */}
              <Route path="/" element={<Navigate to="/login" replace />} />

              {/* Public Routes */}
              <Route element={<PublicRoute />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
              </Route>

              {/* Admin Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminDashboard />} />
                <Route path="students" element={<StudentsPage />} />
                <Route path="teachers" element={<TeachersPage />} />
                <Route path="courses" element={<CoursesPage />} />
                <Route path="subjects" element={<SubjectsPage />} />
                <Route path="batches" element={<BatchesPage />} />
                <Route path="attendance" element={<AttendancePage />} />
                <Route path="materials" element={<MaterialsPage />} />
                <Route path="tests" element={<TestsPage />} />
                <Route path="tests/create" element={<AdminCreateTestPage />} />
                <Route path="tests/:testId/questions" element={<QuestionsPage />} />
                <Route path="results" element={<ReportsPage defaultTab="results" />} />
                <Route path="announcements" element={<AnnouncementsPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="settings" element={<SettingsPage />} />

                {/* LMS Subroutes */}
                <Route path="lms" element={<LmsDashboard />} />
                <Route path="lms/courses" element={<AllCoursesPage />} />
                <Route path="lms/courses/:id" element={<CourseDetailPage />} />
                <Route path="lms/categories" element={<CourseCategoriesPage />} />
                <Route path="lms/assignments" element={<AssignmentsPage />} />

                {/* Finance Subroutes */}
                <Route path="finance" element={<FinanceDashboard />} />
                <Route path="finance/coaching" element={<BranchFinancePage branch="Coaching" />} />
                <Route path="finance/online-learning" element={<BranchFinancePage branch="Online Learning" />} />
                <Route path="finance/guest-lecture" element={<BranchFinancePage branch="Guest Lecture" />} />
                <Route path="finance/client-projects" element={<BranchFinancePage branch="Client Project" />} />
                <Route path="finance/video-media" element={<BranchFinancePage branch="Video Media" />} />
                <Route path="finance/others" element={<BranchFinancePage branch="Others" />} />
                <Route path="finance/ledger" element={<PassbookLedgerPage />} />
                <Route path="finance/students" element={<StudentFeesPage />} />
                <Route path="finance/collect" element={<PaymentCollectionPage />} />
                <Route path="finance/pending" element={<PendingFeesPage />} />
                <Route path="finance/structures" element={<FeeStructurePage />} />
                <Route path="finance/expenses" element={<ExpensesPage />} />
                <Route path="finance/reports" element={<FinancialReportsPage />} />
              </Route>

              {/* Teacher Routes */}
              <Route
                path="/teacher"
                element={
                  <ProtectedRoute allowedRoles={['teacher']}>
                    <TeacherLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<TeacherDashboard />} />
                <Route path="batches" element={<TeacherBatchesPage />} />
                <Route path="students" element={<StudentListPage />} />
                <Route path="attendance" element={<TeacherAttendancePage />} />
                <Route path="doubts" element={<TeacherDoubtsPage />} />
                <Route path="notes/upload" element={<UploadNotesPage />} />
                <Route path="materials" element={<UploadNotesPage />} />
                <Route path="tests/create" element={<CreateTestPage />} />
                <Route path="tests" element={<ManageTestsPage />} />
                <Route path="tests/:testId/questions" element={<QuestionsPage />} />
                <Route path="results" element={<StudentResultsPage />} />
                <Route path="announcements" element={<TeacherAnnouncementsPage />} />
                <Route path="profile" element={<TeacherProfilePage />} />

                {/* Teacher LMS */}
                <Route path="lms/courses" element={<TeacherOnlineCoursesPage />} />
                <Route path="lms/courses/:id" element={<CourseDetailPage />} />
                <Route path="lms/assignments" element={<AssignmentsPage />} />
              </Route>

              {/* Student Routes */}
              <Route
                path="/student"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <StudentLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<StudentDashboard />} />
                <Route path="profile" element={<StudentProfilePage />} />
                <Route path="batch" element={<StudentBatchPage />} />
                <Route path="attendance" element={<StudentAttendancePage />} />
                <Route path="notes" element={<StudyNotesPage />} />
                <Route path="tests" element={<OnlineTestsPage />} />
                <Route path="tests/:testId/instructions" element={<TestInstructionsPage />} />
                <Route path="tests/:testId/attempt" element={<TestAttemptPage />} />
                <Route path="results" element={<StudentResultsHistoryPage />} />
                <Route path="results/:attemptId" element={<TestResultPage />} />
                <Route path="announcements" element={<StudentAnnouncementsPage />} />

                {/* Student LMS & Fees */}
                <Route path="learning" element={<StudentLearningPage />} />
                <Route path="learning/:id" element={<StudentCoursePlayerPage />} />
                <Route path="assignments" element={<StudentAssignmentsPage />} />
                <Route path="fees" element={<StudentFeesViewPage />} />
              </Route>

              {/* Catch-all */}
              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
