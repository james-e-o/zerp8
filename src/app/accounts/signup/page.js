'use client'
import { useEffect, useState } from "react";
import { Eye, EyeOff, Circle, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import Link from "next/link"
import { Spinner } from "@/components/ui/spinner"
import { isEmpty, isEmail } from "validator"
import Image from "next/image";
import { toast } from "sonner";
import { useRouter } from "next/navigation"
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import supabase from "@/config/supabaseClient";
import { useAuth } from "@/components/AuthProvider";
import { google, x } from "@/components/auth/social-icons";

const usernamePattern = /^[a-z0-9_]{3,20}$/

const message = {
  usernameError: 'username is required',
  emailError: 'valid email address required',
  passwordError: 'password must have at least 8 characters, a number, an uppercase letter and a special character',
  validateError: 'password does not match',
  usernameExistsError: 'username already taken',
  usernameInvalidCharsError: 'Only lowercase letters, numbers and underscore (_) are allowed',
}

// Logged-out visitors can read ONLY profile.username (column-level grant in the database)
async function isUsernameAvailable(username) {
  const { data, error } = await supabase
    .from("profile")
    .select("username")
    .eq("username", username)
    .maybeSingle()
  if (error) throw error
  return data === null
}

function Rule({ passed, children }) {
  return (
    <li className={`flex items-center gap-1 ${passed ? "text-green-600" : "text-orange-500"}`}>
      {passed ? <CheckCircle size={11} /> : <Circle size={11} />}
      {children}
    </li>
  )
}

export default function SignupPage() {
  const { user, loading, signup } = useAuth()
  const router = useRouter()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showValidatePassword, setShowValidatePassword] = useState(false)
  const [focused, setFocused] = useState(false)
  const [validateFocused, setValidateFocused] = useState(false)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState("")
  const [passwordValidate, setPasswordValidate] = useState("")
  const [error, setError] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [usernameInvalidChars, setUsernameInvalidChars] = useState(false)
  // Result of the last completed availability check, tagged with the username it was for
  const [checkResult, setCheckResult] = useState({ username: "", status: "idle" })

  useEffect(() => {
    if (!loading && user) router.replace('/dashboard')
  }, [loading, user, router])

  // idle | invalid | checking | available | taken | error, derived from the input and the last check
  const usernameStatus = !username
    ? "idle"
    : !usernamePattern.test(username)
      ? "invalid"
      : checkResult.username === username
        ? checkResult.status
        : "checking"

  // Debounced availability check (500ms after typing stops)
  useEffect(() => {
    if (!username || !usernamePattern.test(username)) return

    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const available = await isUsernameAvailable(username)
        if (!cancelled) setCheckResult({ username, status: available ? "available" : "taken" })
      } catch (err) {
        console.error("Username check failed.", err)
        if (!cancelled) setCheckResult({ username, status: "error" })
      }
    }, 500)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [username])

  const rules = {
    length: password.length >= 8,
    number: /\d/.test(password),
    uppercase: /[A-Z]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  }
  const allValid = Object.values(rules).every(Boolean)

  const handleUsernameChange = (e) => {
    const inputValue = e.target.value.toLowerCase()
    setUsernameInvalidChars(/[^a-z0-9_]/.test(inputValue))
    setUsername(inputValue.replace(/[^a-z0-9_]/g, ''))
  }

  async function Submit(e) {
    e.preventDefault()
    setError(false)
    setErrorMessage('')

    if (isEmpty(username)) { setError(true); setErrorMessage(message.usernameError); return }
    if (!usernamePattern.test(username)) { setError(true); setErrorMessage(message.usernameError); return }
    if (usernameStatus === "taken") { setError(true); setErrorMessage(message.usernameExistsError); return }
    if (isEmpty(email) || !isEmail(email)) { setError(true); setErrorMessage(message.emailError); return }
    if (!allValid) { setError(true); setErrorMessage(message.passwordError); return }
    if (isEmpty(passwordValidate) || passwordValidate !== password) { setError(true); setErrorMessage(message.validateError); return }

    setIsLoading(true)
    try {
      // Re-check on submit: the debounced check may be stale or may have failed
      const available = await isUsernameAvailable(username)
      if (!available) {
        setCheckResult({ username, status: "taken" })
        setError(true)
        setErrorMessage(message.usernameExistsError)
        return
      }

      await signup({ username, email, password })
      setDialogOpen(true)
    } catch (err) {
      setError(true)
      setErrorMessage(err?.message || 'Unable to create your account')
      if (!err?.message) toast("Network error, Retry")
    } finally {
      setIsLoading(false)
    }
  }

  function resetForm() {
    setUsername('')
    setEmail('')
    setPassword('')
    setPasswordValidate('')
    setCheckResult({ username: "", status: "idle" })
    setError(false)
    setErrorMessage('')
  }

  const usernameBorder =
    usernameStatus === "available" ? "border-green-500 focus-visible:border-green-500 focus-visible:ring-green-500/20"
    : usernameStatus === "taken" ? "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-500/20"
    : "border-[#dedee4] focus-visible:border-[#736ce8] focus-visible:ring-[#5148e5]/20"

  return (
    <AlertDialog open={dialogOpen} onOpenChange={setDialogOpen}>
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
                  <h1 className="text-xl text-alt font-bold">Get started with wipify</h1>
                  <FieldDescription>
                    Already have an account? <Link href="/accounts/login">Login</Link>
                  </FieldDescription>
                </div>

                <Field>
                  <FieldLabel htmlFor="username">Username</FieldLabel>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-gray-500 font-medium">@ </span>
                    <Input
                      id="username"
                      className={`min-h-10 rounded bg-white pl-6 text-[13px] ${usernameBorder}`}
                      value={username}
                      onChange={handleUsernameChange}
                      type="text"
                      placeholder="your_username"
                      autoComplete="username"
                      maxLength={20}
                    />
                    {usernameStatus === "checking" && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">
                        <Spinner spinning={true} size={14} />
                      </span>
                    )}
                    {usernameStatus === "available" && (
                      <CheckCircle className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500" size={16} />
                    )}
                  </div>
                  <FieldDescription className={'text-xs ml-1'}>
                    {usernameInvalidChars && <span className="text-orange-500">{message.usernameInvalidCharsError}</span>}
                    {!usernameInvalidChars && error && (errorMessage === message.usernameError || errorMessage === message.usernameExistsError) && (
                      <span className="text-orange-500">{errorMessage}</span>
                    )}
                    {!usernameInvalidChars && !error && usernameStatus === "invalid" && <span className="text-gray-500">at least 3 characters</span>}
                    {!usernameInvalidChars && !error && usernameStatus === "available" && <span className="text-green-600">username is available</span>}
                    {!usernameInvalidChars && !error && usernameStatus === "taken" && <span className="text-red-500">username already taken</span>}
                    {!usernameInvalidChars && !error && usernameStatus === "error" && <span className="text-amber-600">could not check availability, we will confirm when you submit</span>}
                  </FieldDescription>
                </Field>

                <Field>
                  <FieldLabel htmlFor="email">Email</FieldLabel>
                  <Input id="email" className="min-h-10 rounded border-[#dedee4] bg-white text-[13px] focus-visible:border-[#736ce8] focus-visible:ring-[#5148e5]/20" value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="m@example.com" autoComplete="email" />
                  <FieldDescription className={'text-xs ml-1'}>
                    {error && errorMessage === message.emailError && <span className="text-orange-500">{errorMessage}</span>}
                  </FieldDescription>
                </Field>

                <Field>
                  <Field className="grid grid-cols-2 gap-4">
                    <Field>
                      <FieldLabel htmlFor="password">Password</FieldLabel>
                      <div className="relative ">
                        <Input id="password" className={'mt-1 min-h-10 rounded border-[#dedee4] bg-white text-[13px] focus-visible:border-[#736ce8] focus-visible:ring-[#5148e5]/20'} value={password} onChange={(e) => setPassword(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} type={showPassword ? "text" : "password"} placeholder="" autoComplete="new-password" />
                        <Button type="button" variant={'ghost'} onClick={() => setShowPassword(!showPassword)} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700">
                          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </Button>
                      </div>
                      <div className="mt-0 text-[11px] ml-0.5 transition-all">
                        {(focused || errorMessage === message.passwordError) && !isEmpty(password) && (
                          <ul className="space-y-px">
                            <Rule passed={rules.length}>At least 8 characters</Rule>
                            <Rule passed={rules.number}>Contains a number</Rule>
                            <Rule passed={rules.uppercase}>One uppercase letter</Rule>
                            <Rule passed={rules.special}>One special character</Rule>
                          </ul>
                        )}
                      </div>
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="confirm-password">Confirm Password</FieldLabel>
                      <div className="relative ">
                        <Input id="confirm-password" className={'mt-1 min-h-10 rounded border-[#dedee4] bg-white text-[13px] focus-visible:border-[#736ce8] focus-visible:ring-[#5148e5]/20'} value={passwordValidate} onChange={(e) => setPasswordValidate(e.target.value)} onFocus={() => setValidateFocused(true)} onBlur={() => setValidateFocused(false)} type={showValidatePassword ? "text" : "password"} placeholder="" autoComplete="new-password" />
                        <Button type="button" variant={'ghost'} onClick={() => setShowValidatePassword(!showValidatePassword)} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700">
                          {showValidatePassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </Button>
                      </div>
                      <div className="mt-0 text-[11px] ml-0.5 transition-all">
                        {(validateFocused || errorMessage === message.validateError) && !isEmpty(passwordValidate) && (
                          <ul className="space-y-px">
                            <Rule passed={passwordValidate === password}>
                              {passwordValidate === password ? "Passwords match" : "Passwords do not match"}
                            </Rule>
                          </ul>
                        )}
                      </div>
                    </Field>
                  </Field>
                </Field>

                {error && ![message.usernameError, message.usernameExistsError, message.emailError, message.passwordError, message.validateError].includes(errorMessage) && (
                  <p className="m-0 text-xs text-orange-500" role="alert">{errorMessage}</p>
                )}

                <Field>
                  <Button disabled={isLoading} className={'min-h-10 rounded bg-[#5148e5] text-[13px] font-semibold text-white hover:bg-[#4038cc]'} type="submit">{isLoading && <Spinner spinning={isLoading} />}Create Account</Button>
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

      <AlertDialogContent className={''}>
        <AlertDialogHeader>
          <AlertDialogTitle>Confirm your email address</AlertDialogTitle>
          <AlertDialogDescription className={'text-neutral-700'}>
            A confirmation link has been sent to your email <span className="text-green-700">{email}</span>. Open your inbox and click the link to complete your sign-up.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={resetForm} className={'h-8 -mt-1'}>Ok</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}