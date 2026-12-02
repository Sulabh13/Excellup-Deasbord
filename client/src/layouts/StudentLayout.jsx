import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../components/ui'
import DoubtModal from '../components/student/DoubtModal'
import {
  LayoutDashboard, User, Layers, ClipboardList, FileText,
  TestTube2, BarChart2, Megaphone, CreditCard, PlayCircle,
  MessageCircleQuestion
} from 'lucide-react'

const navSections = [
  {
    title: 'Home',
    items: [
      { label: 'Dashboard', path: '/student', icon: LayoutDashboard, end: true },
    ],
  },
  {
    title: 'Learning & Classroom',
    items: [
      { label: 'My Learning', path: '/student/learning', icon: PlayCircle },
      { label: 'My Batch', path: '/student/batch', icon: Layers },
      { label: 'Study Notes', path: '/student/notes', icon: FileText },
      { label: 'Assignments', path: '/student/assignments', icon: FileText },
    ],
  },
  {
    title: 'Exams & Progress',
    items: [
      { label: 'Online Tests', path: '/student/tests', icon: TestTube2 },
      { label: 'My Results', path: '/student/results', icon: BarChart2 },
      { label: 'Attendance', path: '/student/attendance', icon: ClipboardList },
    ],
  },
  {
    title: 'Updates & Account',
    items: [
      { label: 'Announcements', path: '/student/announcements', icon: Megaphone },
      { label: 'My Fees & Receipts', path: '/student/fees', icon: CreditCard },
      { label: 'My Profile', path: '/student/profile', icon: User },
    ],
  },
]

const mobileBottomNav = [
  { label: 'Home', path: '/student', icon: LayoutDashboard, end: true },
  { label: 'Learning', path: '/student/learning', icon: PlayCircle },
  { label: 'Tests', path: '/student/tests', icon: TestTube2 },
  { label: 'Attendance', path: '/student/attendance', icon: ClipboardList },
  { label: 'Fees', path: '/student/fees', icon: CreditCard },
]

export default function StudentLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [doubtOpen, setDoubtOpen] = useState(false)

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <>
      <AppShell
        portalTitle="Excellup"
        portalSubtitle="Student Learning Portal"
        roleLabel="Student Portal"
        roleBadgeClass="bg-emerald-50 text-emerald-700 border border-emerald-200/80"
        headerTitle="Student Learning Portal • Excellup Coding Classes"
        navSections={navSections}
        user={user}
        onLogout={handleLogout}
        profilePath="/student/profile"
        mobileBottomNav={mobileBottomNav}
        headerActions={
          <button
            type="button"
            onClick={() => setDoubtOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold bg-primary-50 text-primary-700 hover:bg-primary-100 border border-primary-200 rounded-lg transition-colors"
          >
            <MessageCircleQuestion className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Ask Doubt</span>
          </button>
        }
      />
      <DoubtModal isOpen={doubtOpen} onClose={() => setDoubtOpen(false)} />
    </>
  )
}
