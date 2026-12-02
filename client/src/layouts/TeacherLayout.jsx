import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../components/ui'
import {
  LayoutDashboard, Layers, Users, ClipboardList,
  FileText, TestTube2, BarChart2, Megaphone,
  User, Video, MessageSquareMore
} from 'lucide-react'

const navSections = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', path: '/teacher', icon: LayoutDashboard, end: true },
    ],
  },
  {
    title: 'Classroom',
    items: [
      { label: 'My Batches', path: '/teacher/batches', icon: Layers },
      { label: 'My Students', path: '/teacher/students', icon: Users },
      { label: 'Attendance', path: '/teacher/attendance', icon: ClipboardList },
      { label: 'Student Doubts', path: '/teacher/doubts', icon: MessageSquareMore },
    ],
  },
  {
    title: 'Curriculum & Exams',
    items: [
      { label: 'Online Courses', path: '/teacher/lms/courses', icon: Video },
      { label: 'Assignments', path: '/teacher/lms/assignments', icon: FileText },
      { label: 'Study Materials', path: '/teacher/materials', icon: FileText },
      { label: 'MCQ Tests', path: '/teacher/tests', icon: TestTube2 },
      { label: 'Student Results', path: '/teacher/results', icon: BarChart2 },
    ],
  },
  {
    title: 'Communication',
    items: [
      { label: 'Announcements', path: '/teacher/announcements', icon: Megaphone },
      { label: 'My Profile', path: '/teacher/profile', icon: User },
    ],
  },
]

export default function TeacherLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <AppShell
      portalTitle="Excellup"
      portalSubtitle="Teacher Workspace"
      roleLabel="Teacher Portal"
      roleBadgeClass="bg-blue-50 text-blue-700 border border-blue-200/80"
      headerTitle="Teacher Portal • Excellup Coding Classes"
      navSections={navSections}
      user={user}
      onLogout={handleLogout}
      profilePath="/teacher/profile"
    />
  )
}
