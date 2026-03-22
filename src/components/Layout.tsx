import {
  BarChart2,
  Calendar,
  CalendarDays,
  Home,
  LogOut,
  Moon,
  Settings,
  Sun,
  Zap,
} from 'lucide-react'
import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'

const navLinkClass =
  'border-b-2 border-transparent pb-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground'

function navLinkActive({ isActive }: { isActive: boolean }) {
  return cn(
    navLinkClass,
    isActive &&
      'border-primary text-primary hover:text-primary',
  )
}

const bottomNavClass =
  'flex flex-1 flex-col items-center justify-center gap-1 py-2 text-muted-foreground transition-colors'

function bottomNavActive({ isActive }: { isActive: boolean }) {
  return cn(
    bottomNavClass,
    isActive && 'text-primary',
  )
}

export default function Layout() {
  const { user, signOut } = useAuth()
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const t = window.setTimeout(() => setMounted(true), 0)
    return () => window.clearTimeout(t)
  }, [])

  const isDark = resolvedTheme === 'dark'

  async function handleSignOut() {
    try {
      await signOut()
      navigate('/auth', { replace: true })
    } catch {
      // optional: toast
    }
  }

  const email = user?.email ?? ''
  const displayEmail =
    email.length > 28 ? `${email.slice(0, 25)}…` : email

  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
          <div className="flex min-w-0 shrink-0 items-center gap-2">
            <Zap
              className="h-6 w-6 shrink-0 text-primary"
              aria-hidden
            />
            <span className="truncate text-lg font-semibold tracking-tight">
              HabitFlow
            </span>
          </div>

          <nav
            className="hidden min-w-0 flex-1 justify-center gap-6 md:flex"
            aria-label="Main"
          >
            <NavLink to="/" end className={navLinkActive}>
              Today
            </NavLink>
            <NavLink to="/week" className={navLinkActive}>
              Week
            </NavLink>
            <NavLink to="/month" className={navLinkActive}>
              Month
            </NavLink>
            <NavLink to="/year" className={navLinkActive}>
              Year
            </NavLink>
            <NavLink to="/habits" className={navLinkActive}>
              Habits
            </NavLink>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="shrink-0"
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              aria-label={
                isDark ? 'Switch to light mode' : 'Switch to dark mode'
              }
            >
              {!mounted ? (
                <Moon className="h-5 w-5" />
              ) : isDark ? (
                <Sun className="h-5 w-5" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
            </Button>
            <span
              className="hidden max-w-[140px] truncate text-sm text-muted-foreground sm:inline"
              title={email}
            >
              {displayEmail}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              aria-label="Sign out"
              onClick={() => void handleSignOut()}
            >
              <LogOut className="h-4 w-4 md:mr-1.5" />
              <span className="hidden md:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-20 md:pb-6">
        <Outlet />
      </main>

      <nav
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] shadow-up dark:shadow-up-dark md:hidden"
        aria-label="Mobile navigation"
      >
        <div className="mx-auto flex max-w-6xl">
          <NavLink to="/" end className={bottomNavActive} aria-label="Home">
            <Home className="h-5 w-5" />
          </NavLink>
          <NavLink
            to="/week"
            className={bottomNavActive}
            aria-label="Week"
          >
            <CalendarDays className="h-5 w-5" />
          </NavLink>
          <NavLink
            to="/month"
            className={bottomNavActive}
            aria-label="Month"
          >
            <Calendar className="h-5 w-5" />
          </NavLink>
          <NavLink
            to="/year"
            className={bottomNavActive}
            aria-label="Year"
          >
            <BarChart2 className="h-5 w-5" />
          </NavLink>
          <NavLink
            to="/habits"
            className={bottomNavActive}
            aria-label="Habits"
          >
            <Settings className="h-5 w-5" />
          </NavLink>
        </div>
      </nav>
    </div>
  )
}
