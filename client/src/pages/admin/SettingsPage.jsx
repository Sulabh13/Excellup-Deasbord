import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../../context/AuthContext'
import { authService, userService, auditLogService } from '../../services'
import {
  PageHeader, Card, Tabs, Button, Input, DataTable
} from '../../components/ui'
import { useForm } from 'react-hook-form'
import { User, Lock, ShieldCheck, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'

export default function SettingsPage() {
  const { user, updateUser } = useAuth()
  const [activeTab, setActiveTab] = useState('profile')
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPwd, setSavingPwd] = useState(false)
  const [logs, setLogs] = useState([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [logsError, setLogsError] = useState('')

  const {
    register: regProfile,
    handleSubmit: hsProfile,
    reset: resetProfile,
    formState: { errors: profileErrors },
  } = useForm({
    defaultValues: { name: user?.name || '', email: user?.email || '' },
  })

  const {
    register: regPwd,
    handleSubmit: hsPwd,
    reset: resetPwd,
    getValues,
    formState: { errors: pwdErrors },
  } = useForm()

  useEffect(() => {
    if (user) {
      resetProfile({ name: user.name || '', email: user.email || '' })
    }
  }, [user, resetProfile])

  const loadAuditLogs = useCallback(async () => {
    setLogsLoading(true)
    try {
      const res = await auditLogService.getAll({ limit: 30 })
      setLogs(res.data?.data?.logs || [])
      setLogsError('')
    } catch {
      setLogsError('Failed to load audit logs. Please retry.')
    } finally {
      setLogsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (activeTab === 'audit') {
      let active = true
      Promise.resolve().then(() => {
        if (active) loadAuditLogs()
      })
      return () => { active = false }
    }
    return undefined
  }, [activeTab, loadAuditLogs])

  const onProfile = async (data) => {
    setSavingProfile(true)
    try {
      const res = await userService.updateProfile({ name: data.name })
      const updatedUser = res.data?.data?.user
      if (updatedUser) updateUser(updatedUser)
      toast.success('Profile updated!')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile')
    } finally {
      setSavingProfile(false)
    }
  }

  const onPassword = async (data) => {
    setSavingPwd(true)
    try {
      await authService.changePassword({ currentPassword: data.current, newPassword: data.newPass })
      toast.success('Password changed!')
      resetPwd()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password')
    } finally {
      setSavingPwd(false)
    }
  }

  const logColumns = [
    {
      key: 'action',
      label: 'Action',
      className: 'font-mono text-xs font-semibold text-primary-700',
    },
    {
      key: 'user',
      label: 'User',
      render: (log) => (
        <div>
          <p className="font-medium text-gray-900">{log.user?.name || 'System'}</p>
          <p className="text-[11px] text-gray-500">{log.user?.email || ''}</p>
        </div>
      ),
    },
    {
      key: 'details',
      label: 'Details',
      className: 'text-gray-600 text-xs',
      render: (log) => log.details || '—',
    },
    {
      key: 'createdAt',
      label: 'Timestamp',
      className: 'text-gray-500 text-xs tabular-nums',
      render: (log) => new Date(log.createdAt).toLocaleString('en-IN'),
    },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Settings & Audit Logs"
        description="Manage administrator profile, account password, and review security activity."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Settings' }]}
      />

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'profile', label: 'Profile', icon: User },
          { id: 'security', label: 'Security', icon: Lock },
          { id: 'audit', label: 'Audit Logs', icon: ShieldCheck },
        ]}
      />

      {activeTab === 'profile' && (
        <Card title="Admin Profile" className="max-w-lg">
          <form onSubmit={hsProfile(onProfile)} className="space-y-4">
            <div className="flex items-center gap-4 pb-4 border-b border-gray-100">
              <div className="w-14 h-14 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 text-xl font-bold">
                {user?.name?.[0]?.toUpperCase() || 'A'}
              </div>
              <div>
                <p className="font-semibold text-gray-900">{user?.name}</p>
                <p className="text-gray-500 text-xs capitalize">{user?.role} account</p>
              </div>
            </div>
            <Input
              label="Full Name"
              required
              error={profileErrors.name?.message}
              {...regProfile('name', { required: 'Name is required' })}
            />
            <Input label="Email" disabled {...regProfile('email')} />
            <Button type="submit" variant="primary" loading={savingProfile}>
              Save Changes
            </Button>
          </form>
        </Card>
      )}

      {activeTab === 'security' && (
        <Card title="Change Password" subtitle="Use at least 6 characters for your administrator password" className="max-w-lg">
          <form onSubmit={hsPwd(onPassword)} className="space-y-4">
            <Input
              label="Current Password"
              type="password"
              required
              error={pwdErrors.current?.message}
              {...regPwd('current', { required: 'Current password is required' })}
            />
            <Input
              label="New Password"
              type="password"
              required
              error={pwdErrors.newPass?.message}
              {...regPwd('newPass', {
                required: 'New password is required',
                minLength: { value: 6, message: 'Minimum 6 characters' },
              })}
            />
            <Input
              label="Confirm New Password"
              type="password"
              required
              error={pwdErrors.confirm?.message}
              {...regPwd('confirm', {
                required: 'Please confirm your new password',
                validate: (v) => v === getValues('newPass') || 'Passwords must match',
              })}
            />
            <Button type="submit" variant="primary" loading={savingPwd}>
              Update Password
            </Button>
          </form>
        </Card>
      )}

      {activeTab === 'audit' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Security &amp; Activity Audit Logs</h2>
              <p className="text-xs text-gray-500">Recent authentication and administrative events</p>
            </div>
            <Button variant="secondary" size="sm" leftIcon={RefreshCw} onClick={loadAuditLogs} loading={logsLoading}>
              Refresh
            </Button>
          </div>

          <DataTable
            columns={logColumns}
            data={logs}
            loading={logsLoading}
            error={logsError}
            onRetry={loadAuditLogs}
            emptyState={{
              icon: ShieldCheck,
              title: 'No audit logs recorded yet',
              description: 'Administrative and authentication actions will appear here.',
            }}
            mobileRender={(log) => (
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-primary-700">{log.action}</span>
                  <span className="text-gray-400 tabular-nums">
                    {new Date(log.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
                <p className="font-medium text-gray-900">{log.user?.name || 'System'}</p>
                {log.details && <p className="text-gray-500">{log.details}</p>}
              </div>
            )}
          />
        </div>
      )}
    </div>
  )
}
