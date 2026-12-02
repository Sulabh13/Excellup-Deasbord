import { useState, useEffect } from 'react'
import { useAuth } from '../../context/AuthContext'
import { authService, userService } from '../../services'
import { PageHeader, Card, Tabs, Button, Input } from '../../components/ui'
import { useForm } from 'react-hook-form'
import { User, Lock } from 'lucide-react'
import toast from 'react-hot-toast'

export default function TeacherProfilePage() {
  const { user, updateUser } = useAuth()
  const [tab, setTab] = useState('profile')
  const [profile, setProfile] = useState(null)
  const [saving, setSaving] = useState(false)
  const [savingPwd, setSavingPwd] = useState(false)

  const {
    register: regProfile,
    handleSubmit: hsProfile,
    reset: resetProfile,
    formState: { errors: profileErrors },
  } = useForm()

  const {
    register: regPwd,
    handleSubmit: hsPwd,
    reset: resetPwd,
    getValues,
    formState: { errors: pwdErrors },
  } = useForm()

  useEffect(() => {
    authService
      .getMe()
      .then((res) => {
        const { user: u, profile: p } = res.data?.data || {}
        setProfile(p)
        resetProfile({
          name: u?.name || user?.name || '',
          phone: p?.phone || '',
          address: p?.address || '',
          qualification: p?.qualification || '',
          experience: p?.experience ?? 0,
        })
      })
      .catch(() => {})
  }, [resetProfile, user?.name])

  const onSaveProfile = async (data) => {
    setSaving(true)
    try {
      const res = await userService.updateProfile(data)
      const { user: u, profile: p } = res.data?.data || {}
      if (u) updateUser(u)
      if (p) setProfile(p)
      toast.success('Profile updated successfully!')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile')
    } finally {
      setSaving(false)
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

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      <PageHeader
        title="My Profile"
        description="Manage your faculty details and account security."
        breadcrumbs={[{ label: 'Teacher', to: '/teacher' }, { label: 'Profile' }]}
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'profile', label: 'Profile Details', icon: User },
          { id: 'password', label: 'Change Password', icon: Lock },
        ]}
      />

      {tab === 'profile' ? (
        <Card className="space-y-6">
          <div className="flex items-center gap-4 pb-4 border-b border-gray-100">
            <div className="w-14 h-14 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 text-xl font-bold">
              {user?.name?.[0]?.toUpperCase() || 'T'}
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">{user?.name}</h2>
              <p className="text-gray-500 text-xs">{user?.email}</p>
              <span className="badge badge-purple mt-1.5">
                Teacher • {profile?.assignedBatches?.length || 0} Batches
              </span>
            </div>
          </div>

          <form onSubmit={hsProfile(onSaveProfile)} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                required
                error={profileErrors.name?.message}
                {...regProfile('name', { required: 'Name is required' })}
              />
              <Input label="Phone" placeholder="+91 ..." {...regProfile('phone')} />
              <Input label="Qualification" placeholder="e.g. M.Tech CS" {...regProfile('qualification')} />
              <Input label="Experience (Years)" type="number" min="0" {...regProfile('experience')} />
            </div>
            <Input label="Address" placeholder="City, State" {...regProfile('address')} />
            <Button type="submit" variant="primary" loading={saving}>
              Save Profile
            </Button>
          </form>
        </Card>
      ) : (
        <Card title="Change Password" className="max-w-md">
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
              label="Confirm Password"
              type="password"
              required
              error={pwdErrors.confirm?.message}
              {...regPwd('confirm', {
                required: 'Please confirm password',
                validate: (v) => v === getValues('newPass') || 'Passwords must match',
              })}
            />
            <Button type="submit" variant="primary" loading={savingPwd}>
              Update Password
            </Button>
          </form>
        </Card>
      )}
    </div>
  )
}
