import { useState, useEffect } from 'react'
import { NavLink, Outlet, Link } from 'react-router-dom'
import NotificationBell from './NotificationBell'
import {
  Menu, X, LogOut, PanelLeftClose, PanelLeftOpen
} from 'lucide-react'

/**
 * Unified responsive application shell supporting desktop collapsible sidebar,
 * tablet/mobile drawer navigation, accessible skip link, and optional mobile bottom nav.
 */
export default function AppShell({
  portalTitle = 'Excellup',
  portalSubtitle = 'Coding Classes, Balaghat',
  roleLabel = 'Portal',
  roleBadgeClass = 'bg-primary-50 text-primary-700 border border-primary-200/70',
  headerTitle = 'Excellup Learning & Institute Platform',
  navSections = [],
  user,
  onLogout,
  profilePath,
  headerActions,
  mobileBottomNav = [],
}) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    if (!drawerOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  const initial = user?.name?.[0]?.toUpperCase() || portalTitle[0] || 'E'

  return (
    <div className="flex h-screen bg-[#F8FAFC] overflow-hidden">
      {/* Skip link for keyboard navigation */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary-600 focus:text-white focus:rounded-lg focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Mobile / Tablet Drawer Backdrop */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/45 backdrop-blur-[1px] lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label={`${roleLabel} navigation`}
        className={`fixed lg:static inset-y-0 left-0 z-40 bg-white border-r border-gray-200/80 flex flex-col transition-all duration-200 ${
          collapsed ? 'lg:w-[74px]' : 'lg:w-64'
        } w-68 max-w-[82vw] ${
          drawerOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center gap-2.5 px-4 border-b border-gray-100 flex-shrink-0">
          {collapsed ? (
            <img
              src="/excellup.svg"
              alt={portalTitle}
              className="w-8 h-8 object-contain flex-shrink-0"
            />
          ) : (
            <div className="min-w-0 flex-1">
              <img
                src="/images/linear-light.svg"
                alt={portalTitle}
                className="h-6 w-auto max-w-full object-contain object-left"
              />
              {portalSubtitle && (
                <p className="text-[11px] text-gray-500 leading-tight truncate mt-0.5">{portalSubtitle}</p>
              )}
            </div>
          )}
          <button
            type="button"
            className="ml-auto lg:hidden p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {/* Role Pill */}
        {!collapsed && (
          <div className="px-4 pt-3 pb-1">
            <span className={`inline-flex items-center text-[11px] font-semibold px-2.5 py-1 rounded-md ${roleBadgeClass}`}>
              {roleLabel}
            </span>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
          {navSections.map((section, sIdx) => (
            <div key={section.title || sIdx} className="space-y-1">
              {section.title && !collapsed && (
                <p className="px-3 text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  {section.title}
                </p>
              )}
              {section.items.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    title={collapsed ? item.label : undefined}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center ${
                        collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                      } py-2.5 rounded-lg text-[13px] font-medium transition-colors min-h-[40px] ${
                        isActive
                          ? 'bg-primary-50 text-primary-700 font-semibold'
                          : 'text-gray-600 hover:bg-gray-100/80 hover:text-gray-900'
                      }`
                    }
                  >
                    {Icon && <Icon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />}
                    {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                    {!collapsed && item.badge !== undefined && item.badge > 0 && (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-primary-100 text-primary-700 tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>

        {/* User Profile Footer */}
        <div className="p-3 border-t border-gray-100 flex-shrink-0">
          {profilePath ? (
            <Link
              to={profilePath}
              onClick={() => setDrawerOpen(false)}
              title={collapsed ? user?.name : undefined}
              className={`flex items-center gap-3 p-2 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors ${
                collapsed ? 'justify-center' : ''
              }`}
            >
              <div className="w-8 h-8 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-semibold text-sm flex-shrink-0">
                {initial}
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-gray-900 truncate">{user?.name}</p>
                  <p className="text-[11px] text-gray-500 truncate">{user?.studentId || user?.email}</p>
                </div>
              )}
            </Link>
          ) : (
            <div
              title={collapsed ? user?.name : undefined}
              className={`flex items-center gap-3 p-2 rounded-xl bg-gray-50 ${
                collapsed ? 'justify-center' : ''
              }`}
            >
              <div className="w-8 h-8 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-semibold text-sm flex-shrink-0">
                {initial}
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-gray-900 truncate">{user?.name}</p>
                  <p className="text-[11px] text-gray-500 truncate">{user?.studentId || user?.email}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 bg-white border-b border-gray-200/80 flex items-center justify-between px-4 sm:px-6 z-20 flex-shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden p-2 -ml-1 rounded-lg text-gray-500 hover:text-gray-800 hover:bg-gray-100"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="hidden sm:block text-sm font-semibold text-gray-800 truncate">{headerTitle}</p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 ml-auto">
            {headerActions}
            <NotificationBell />
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors min-h-[36px]"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <main
          id="main-content"
          className={`flex-1 overflow-y-auto p-4 sm:p-6 ${
            mobileBottomNav.length > 0 ? 'pb-24 lg:pb-6' : ''
          }`}
        >
          <div className="max-w-[1440px] mx-auto">
            <Outlet />
          </div>
        </main>

        {/* Optional Mobile Bottom Navigation (for Student learning mobility) */}
        {mobileBottomNav.length > 0 && (
          <nav
            aria-label="Mobile quick navigation"
            className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-gray-200 px-2 py-1.5 flex items-center justify-around shadow-lg"
          >
            {mobileBottomNav.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-lg text-[10px] font-medium min-w-[56px] min-h-[44px] transition-colors ${
                      isActive ? 'text-primary-700 bg-primary-50 font-semibold' : 'text-gray-500'
                    }`
                  }
                >
                  {Icon && <Icon className="w-4 h-4" aria-hidden="true" />}
                  <span className="truncate">{item.label}</span>
                </NavLink>
              )
            })}
          </nav>
        )}
      </div>
    </div>
  )
}
