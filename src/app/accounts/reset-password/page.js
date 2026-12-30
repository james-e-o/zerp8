'use client'
import { useState } from "react";
import { Eye, EyeOff, CheckCircle, Circle, ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import Link from "next/link"
import { Spinner } from "@/components/ui/spinner"
import { isEmpty } from "validator"
import Image from "next/image";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useAuth } from "@/components/AuthProvider";

const message = {
  passwordError: 'password must have at least 8 characters, a number, an uppercase letter and a special character',
  confirmError: 'passwords do not match',
}

function Rule({ passed, children }) {
  return (
    <li className={`flex items-center gap-1 ${passed ? "text-green-600" : "text-orange-500"}`}>
      {passed ? <CheckCircle size={11} /> : <Circle size={11} />}
      {children}
    </li>
  )
}

export default function ResetPasswordPage() {
  // The reset link signs the person in with a short-lived recovery session. AuthProvider
  // finishes reading it before `loading` turns false, so no separate session check is needed.
  const { user, loading, updatePassword, logout } = useAuth()

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [focused, setFocused] = useState(false)
  const [confirmFocused, setConfirmFocused] = useState(false)
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)

  const rules = {
    length: password.length >= 8,
    number: /\d/.test(password),
    uppercase: /[A-Z]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  }
  const allValid = Object.values(rules).every(Boolean)

  async function Submit(e) {
    e.preventDefault()
    setError(false)
    setErrorMessage('')

    if (isEmpty(password) || !allValid) {
      setError(true)
      setErrorMessage(message.passwordError)
      return
    }
    if (isEmpty(confirmPassword) || confirmPassword !== password) {
      setError(true)
      setErrorMessage(message.confirmError)
      return
    }

    setIsLoading(true)
    try {
      await updatePassword(password)
      setPassword('')
      setConfirmPassword('')
      setDialogOpen(true)

      // Sign out of the recovery session, then send them to the login page
      setTimeout(() => {
        logout({ redirectTo: '/accounts/login' }).catch((err) => console.error(err))
      }, 2000)
    } catch (err) {
      setError(true)
      setErrorMessage(err?.message || 'Failed to reset password')
      if (!err?.message) toast("Network error, Retry", { className: 'bg-red-500 text-white' })
    } finally {
      setIsLoading(false)
    }
  }

  const linkInvalid = !loading && !user

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <div className="bg-background flex min-h-svh flex-col items-center justify-center gap-6 p-6 md:p-10">
        <div className="w-full -mt-20 max-w-sm">
          <div className={cn("flex flex-col gap-6")}>
            <form onSubmit={Submit}>
              <FieldGroup>
                <div className="flex flex-col items-center gap-2 text-center">
                  <a href="#" className="flex flex-col items-center gap-2 font-medium">
                    <div className="flex size-8 items-center justify-center rounded-md">
                      <div className="inline-flex pt-0 md:pt-0 size-8 justify-center">
                        <Image className="w-7/8 scale-75 " src="/wiplee-logo.png" alt="wipify" width={200} height={200} priority />
                      </div>
                    </div>
                  </a>
                  <h1 className="text-xl text-alt font-bold">Set Your New Password</h1>
                  <FieldDescription>
                    Create a strong password to secure your account
                  </FieldDescription>
                </div>

                {loading && (
                  <div className="flex justify-center py-6"><Spinner spinning={true} /></div>
                )}

                {linkInvalid && (
                  <div className="bg-orange-50 border border-orange-200 rounded p-3">
                    <FieldDescription className="text-orange-700">
                      Invalid or expired reset link. Please request a new password reset.
                    </FieldDescription>
                    <Link href="/accounts/forgot-password">
                      <Button variant="outline" type="button" className="w-full mt-3">
                        Request New Reset Link
                      </Button>
                    </Link>
                  </div>
                )}

                {/* FIXED: the old condition was `!error || x && (...)`. Because && binds tighter
                    than ||, the fields were hidden until a validation error appeared. */}
                {!loading && user && (
                  <>
                    <Field className={'gap-1'}>
                      <FieldLabel htmlFor="password">New Password</FieldLabel>
                      <div className="relative">
                        <Input id="password" className={'mt-1'} value={password} onChange={(e) => setPassword(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} type={showPassword ? "text" : "password"} placeholder="" autoComplete="new-password" />
                        <Button type="button" variant={'ghost'} onClick={() => setShowPassword(!showPassword)} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700">
                          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </Button>
                      </div>
                      <div className="mt-2 text-[11px] ml-0.5 transition-all">
                        {(focused || (error && errorMessage === message.passwordError)) && !isEmpty(password) && (
                          <ul className="space-y-px">
                            <Rule passed={rules.length}>At least 8 characters</Rule>
                            <Rule passed={rules.number}>Contains a number</Rule>
                            <Rule passed={rules.uppercase}>One uppercase letter</Rule>
                            <Rule passed={rules.special}>One special character</Rule>
                          </ul>
                        )}
                      </div>
                    </Field>

                    <Field className={'gap-1'}>
                      <FieldLabel htmlFor="confirm-password">Confirm Password</FieldLabel>
                      <div className="relative">
                        <Input id="confirm-password" className={'mt-1'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} onFocus={() => setConfirmFocused(true)} onBlur={() => setConfirmFocused(false)} type={showConfirmPassword ? "text" : "password"} placeholder="" autoComplete="new-password" />
                        <Button type="button" variant={'ghost'} onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700">
                          {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </Button>
                      </div>
                      <div className="mt-2 text-[11px] ml-0.5 transition-all">
                        {(confirmFocused || (error && errorMessage === message.confirmError)) && !isEmpty(confirmPassword) && (
                          <ul className="space-y-px">
                            <Rule passed={confirmPassword === password}>
                              {confirmPassword === password ? "Passwords match" : "Passwords do not match"}
                            </Rule>
                          </ul>
                        )}
                      </div>
                      <FieldDescription className={'text-xs ml-1'}>
                        {error && errorMessage !== message.passwordError && errorMessage !== message.confirmError && (
                          <span className="text-orange-500">{errorMessage}</span>
                        )}
                      </FieldDescription>
                    </Field>

                    <Field>
                      <Button disabled={isLoading} className={'bg-core'} type="submit">
                        {isLoading && <Spinner spinning={isLoading} />}
                        Reset Password
                      </Button>
                    </Field>

                    <FieldSeparator />

                    <Field>
                      <Link href="/accounts/login">
                        <Button variant="outline" type="button" className="w-full">
                          <ArrowLeft size={16} className="mr-2" />
                          Back to Login
                        </Button>
                      </Link>
                    </Field>
                  </>
                )}
              </FieldGroup>
            </form>
          </div>
        </div>
      </div>

      <DialogContent className={''}>
        <DialogHeader>
          <DialogTitle>Password Reset Successful <CheckCircle className="text-green-600 inline ml-2" size={20} /></DialogTitle>
          <DialogDescription className={'text-neutral-700'}>
            Your password has been successfully reset. You will be redirected to the login page shortly.
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  )
}