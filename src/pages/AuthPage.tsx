import { useEffect, useState, type FormEvent } from 'react'
import * as Tabs from '@radix-ui/react-tabs'
import { Loader2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from '@/components/ui/toast'

import { useAuth } from '@/contexts/AuthContext'
import { usePageTitle } from '@/lib/usePageTitle'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

export default function AuthPage() {
  usePageTitle('Sign in')
  const { user, loading: authLoading, signIn, signUp } = useAuth()
  const navigate = useNavigate()

  const [signInEmail, setSignInEmail] = useState('')
  const [signInPassword, setSignInPassword] = useState('')
  const [signInSubmitting, setSignInSubmitting] = useState(false)

  const [signUpEmail, setSignUpEmail] = useState('')
  const [signUpPassword, setSignUpPassword] = useState('')
  const [signUpConfirm, setSignUpConfirm] = useState('')
  const [signUpSubmitting, setSignUpSubmitting] = useState(false)

  useEffect(() => {
    if (!authLoading && user) {
      navigate('/', { replace: true })
    }
  }, [authLoading, user, navigate])

  function getErrorMessage(err: unknown): string {
    if (err instanceof Error) return err.message
    if (
      typeof err === 'object' &&
      err !== null &&
      'message' in err &&
      typeof (err as { message: unknown }).message === 'string'
    ) {
      return (err as { message: string }).message
    }
    return 'Something went wrong'
  }

  async function handleSignIn(e: FormEvent) {
    e.preventDefault()
    setSignInSubmitting(true)
    try {
      await signIn(signInEmail, signInPassword)
      toast.success('Signed in successfully')
      navigate('/', { replace: true })
    } catch (err) {
      toast.error(getErrorMessage(err) || 'Could not sign in. Try again.')
    } finally {
      setSignInSubmitting(false)
    }
  }

  async function handleSignUp(e: FormEvent) {
    e.preventDefault()
    if (signUpPassword !== signUpConfirm) {
      toast.error('Passwords do not match')
      return
    }
    setSignUpSubmitting(true)
    try {
      await signUp(signUpEmail, signUpPassword)
      toast.success('Check your email to confirm your account')
      setSignUpEmail('')
      setSignUpPassword('')
      setSignUpConfirm('')
    } catch (err) {
      toast.error(getErrorMessage(err) || 'Could not create account.')
    } finally {
      setSignUpSubmitting(false)
    }
  }

  if (authLoading) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background">
        <Loader2
          className="h-8 w-8 animate-spin text-muted-foreground"
          aria-hidden
        />
      </div>
    )
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-8 bg-background px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">
        HabitFlow
      </h1>

      <Card className="w-full max-w-md border-border bg-card text-card-foreground shadow-md">
        <CardHeader className="space-y-1 text-center sm:text-left">
          <CardTitle className="text-xl">Welcome</CardTitle>
          <CardDescription>
            Sign in to your account or create a new one.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs.Root defaultValue="signin" className="w-full">
            <Tabs.List className="mb-6 inline-flex h-10 w-full items-center justify-center rounded-md bg-muted p-1 text-muted-foreground">
              <Tabs.Trigger
                value="signin"
                className={cn(
                  'inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-background transition-all',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                  'disabled:pointer-events-none disabled:opacity-50',
                  'data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm',
                )}
              >
                Sign In
              </Tabs.Trigger>
              <Tabs.Trigger
                value="signup"
                className={cn(
                  'inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-background transition-all',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                  'disabled:pointer-events-none disabled:opacity-50',
                  'data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm',
                )}
              >
                Sign Up
              </Tabs.Trigger>
            </Tabs.List>

            <Tabs.Content value="signin" className="outline-none">
              <form onSubmit={handleSignIn} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signin-email">Email</Label>
                  <Input
                    id="signin-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={signInEmail}
                    onChange={(e) => setSignInEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signin-password">Password</Label>
                  <Input
                    id="signin-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={signInPassword}
                    onChange={(e) => setSignInPassword(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={signInSubmitting}
                >
                  {signInSubmitting ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden />
                      Signing in…
                    </>
                  ) : (
                    'Sign In'
                  )}
                </Button>
              </form>
            </Tabs.Content>

            <Tabs.Content value="signup" className="outline-none">
              <form onSubmit={handleSignUp} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signup-email">Email</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={signUpEmail}
                    onChange={(e) => setSignUpEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">Password</Label>
                  <Input
                    id="signup-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={signUpPassword}
                    onChange={(e) => setSignUpPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-confirm">Confirm password</Label>
                  <Input
                    id="signup-confirm"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={signUpConfirm}
                    onChange={(e) => setSignUpConfirm(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={signUpSubmitting}
                >
                  {signUpSubmitting ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden />
                      Creating account…
                    </>
                  ) : (
                    'Create Account'
                  )}
                </Button>
              </form>
            </Tabs.Content>
          </Tabs.Root>
        </CardContent>
      </Card>
    </div>
  )
}
