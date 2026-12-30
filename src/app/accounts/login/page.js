'use client'
import { Suspense, useEffect, useState } from "react";
import { Eye, EyeOff, Check } from "lucide-react";
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import Link from "next/link"
import { Spinner } from "@/components/ui/spinner"
import { isEmpty, isEmail } from "validator"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner";
import Image from "next/image";
import { useAuth } from "@/components/AuthProvider";
import { google, x } from "@/components/auth/social-icons";

const message = {
  emailError: 'valid email address required',
  passwordError: 'password cannot be empty',
  passwordError2: 'incorrect email or password',
  notConfirmed: 'please confirm your email address first',
}

function friendlyLoginError(error) {
  const text = String(error?.message || '').toLowerCase()
  if (text.includes('invalid login credentials')) return message.passwordError2
  if (text.includes('email not confirmed')) return message.notConfirmed
  return error?.message || 'unable to sign in'
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-svh" aria-busy="true" />}>
      <LoginForm />
    </Suspense>
  )
}

function LoginForm() {
  const { user, loading, login } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const confirmedEmail = searchParams.get('confirmed') || ''

  const [showPassword, setShowPassword] = useState(false)
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState(confirmedEmail)
  const [error, setError] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [dialogDismissed, setDialogDismissed] = useState(false)

  // Already signed in: go straight to the app. A fresh email confirmation is the exception,
  // so the "Email confirmed" dialog can be shown first.
  useEffect(() => {
    if (!loading && user && !confirmedEmail) router.replace('/dashboard')
  }, [loading, user, confirmedEmail, router])

  async function Submit(e) {
    e.preventDefault()
    setError(false)
    setErrorMessage('')

    if (isEmpty(email) || !isEmail(email)) {
      setError(true)
      setErrorMessage(message.emailError)
      return
    }
    if (isEmpty(password)) {
      setError(true)
      setErrorMessage(message.passwordError)
      return
    }

    setIsLoading(true)
    try {
      await login(email, password)
      router.replace('/dashboard')
    } catch (err) {
      setError(true)
      setErrorMessage(friendlyLoginError(err))
      if (!err?.message) toast('Network error, Retry')
    } finally {
      setIsLoading(false)
    }
  }

  function handleDialogChange(open) {
    if (open) return
    setDialogDismissed(true)
    router.replace('/accounts/login')
  }

  return (
    <Dialog open={Boolean(confirmedEmail) && !dialogDismissed} onOpenChange={handleDialogChange}>
      <div className="h-svh max-h-svh overflow-y-auto bg-[#f7f7f4] text-[#17192a] flex min-h-svh flex-col items-center justify-center gap-6 p-6 md:p-10">
        <div className="w-full -mt-20 max-w-sm">
          <div className={cn("flex flex-col gap-6")}>
            <form onSubmit={Submit} className="rounded-xl border border-[#e6e5e2] bg-white p-5 shadow-[0_16px_42px_rgba(23,25,42,0.07)] sm:p-6">
              <FieldGroup>
                <div className="flex flex-col items-center gap-2 text-center">
                  <a href="#" className="flex flex-col items-center gap-2 font-medium">
                    <div className="flex size-8 items-center justify-center rounded-md">
                      <div className="inline-flex pt-0 md:pt-0 size-8 justify-center">
                        <Image className="w-7/8 scale-75 " src="/wiplee-logo.png" alt="wipify" width={200} height={200} priority />
                      </div>
                    </div>
                  </a>
                  <h1 className="text-xl text-army font-bold">Welcome back to wipify.</h1>
                  <FieldDescription>
                    Don&apos;t have an account? <Link href="/accounts/signup">Sign up</Link>
                  </FieldDescription>
                </div>

                <Field>
                  <FieldLabel htmlFor="email">Email</FieldLabel>
                  <Input id="email" className="min-h-10 rounded border-[#dedee4] bg-white text-[13px] focus-visible:border-[#736ce8] focus-visible:ring-[#5148e5]/20" value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="m@example.com" autoComplete="email" required />
                  <FieldDescription className={'text-xs ml-1'}>
                    {error && errorMessage === message.emailError && (
                      <span className="text-orange-500">{errorMessage}</span>
                    )}
                  </FieldDescription>
                </Field>

                <Field className={'gap-1'}>
                  <FieldLabel className={'ml-1 mb-0'} htmlFor="password">Password</FieldLabel>
                  <div className="relative ">
                    <Input id="password" className={'mt-1 min-h-10 rounded border-[#dedee4] bg-white text-[13px] focus-visible:border-[#736ce8] focus-visible:ring-[#5148e5]/20'} value={password} onChange={(e) => setPassword(e.target.value)} type={showPassword ? "text" : "password"} placeholder="***" autoComplete="current-password" required />
                    <Button type="button" variant={'ghost'} onClick={() => setShowPassword(!showPassword)} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700">
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </Button>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-2">
                    <Link href="/accounts/forgot-password">
                      <Button type="button" variant="ghost" className="h-auto p-0 text-xs text-gray-600 hover:text-gray-800">
                        Forgot password?
                      </Button>
                    </Link>
                  </div>
                  <FieldDescription className="mt-0 text-xs ml-0.5 transition-all">
                    {error && errorMessage !== message.emailError && (
                      <span className="text-orange-500">{errorMessage}</span>
                    )}
                  </FieldDescription>
                </Field>

                <Field>
                  <Button disabled={isLoading} className={'min-h-10 rounded bg-[#5148e5] text-[13px] font-semibold text-white hover:bg-[#4038cc]'} type="submit">{isLoading && <Spinner spinning={isLoading} />}Login</Button>
                </Field>

                <FieldSeparator>Or</FieldSeparator>
                <Field className="grid gap-4 sm:grid-cols-2">
                  <Button disabled variant="outline" type="button">
                    {x}
                    Continue with X
                  </Button>
                  <Button disabled variant="outline" type="button">
                    {google}
                    Continue with Google
                  </Button>
                </Field>
              </FieldGroup>
            </form>
            <FieldDescription className="px-6 text-center">
              By clicking continue, you agree to our <a href="#">Terms of Service</a>{" "}
              and <a href="#">Privacy Policy</a>.
            </FieldDescription>
          </div>
        </div>
      </div>

      <DialogContent className={''}>
        <DialogHeader>
          <DialogTitle>Email Confirmed <Check className="text-army inline" /></DialogTitle>
          <DialogDescription className={'text-neutral-700'}>
            Your email <span className="text-core">{confirmedEmail}</span> has been confirmed, continue to login.
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  )
}