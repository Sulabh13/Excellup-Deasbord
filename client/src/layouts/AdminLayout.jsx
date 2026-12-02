import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../components/ui'
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, Layers,
  ClipboardList, FileText, TestTube2, BarChart2, Megaphone,
  Settings, BookMarked, Video, DollarSign, CreditCard,
  AlertCircle, BookOpenCheck, Receipt, Briefcase
} from 'lucide-react'

const navSections = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', path: '/admin', icon: LayoutDashboard, end: true },
    ],
  },
  {
    title: 'People',
    items: [
      { label: 'Students', path: '/admin/students', icon: GraduationCap },
      { label: 'Teachers', path: '/admin/teachers', icon: Users },
    ],
  },
  {
    title: 'Academics',
    items: [
      { label: 'Courses', path: '/admin/courses', icon: BookOpen },
      { label: 'Subjects', path: '/admin/subjects', icon: BookMarked },
      { label: 'Batches', path: '/admin/batches', icon: Layers },
      { label: 'Attendance', path: '/admin/attendance', icon: ClipboardList },
      { label: 'Study Materials', path: '/admin/materials', icon: FileText },
      { label: 'MCQ Tests', path: '/admin/tests', icon: TestTube2 },
      { label: 'Test Results', path: '/admin/results', icon: BarChart2 },
    ],
  },
  {
    title: 'Online Learning (LMS)',
    items: [
      { label: 'LMS Overview', path: '/admin/lms', icon: Video, end: true },
      { label: 'Online Courses', path: '/admin/lms/courses', icon: BookOpen },
      { label: 'Assignments', path: '/admin/lms/assignments', icon: FileText },
    ],
  },
  {
    title: 'Finance',
    items: [
      { label: 'Finance Overview', path: '/admin/finance', icon: DollarSign, end: true },
      { label: 'Student Fees', path: '/admin/finance/students', icon: GraduationCap },
      { label: 'Collect Fee', path: '/admin/finance/collect', icon: CreditCard },
      { label: 'Pending Dues', path: '/admin/finance/pending', icon: AlertCircle },
      { label: 'Passbook Ledger', path: '/admin/finance/ledger', icon: BookOpenCheck },
      { label: 'Expenses', path: '/admin/finance/expenses', icon: Receipt },
      { label: 'Business Verticals', path: '/admin/finance/coaching', icon: Briefcase },
      { label: 'Financial Reports', path: '/admin/finance/reports', icon: BarChart2 },
    ],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Academic Reports', path: '/admin/reports', icon: BarChart2 },
      { label: 'Announcements', path: '/admin/announcements', icon: Megaphone },
      { label: 'Settings & Audit', path: '/admin/settings', icon: Settings },
    ],
  },
]

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <AppShell
      portalTitle="Excellup"
      portalSubtitle="Coding Classes, Balaghat"
      roleLabel="Admin Portal"
      roleBadgeClass="bg-primary-50 text-primary-700 border border-primary-200/80"
      headerTitle="Excellup Institute & Learning Administration"
      navSections={navSections}
      user={user}
      onLogout={handleLogout}
      profilePath="/admin/settings"
    />
  )
}
