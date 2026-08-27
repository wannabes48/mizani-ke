"use client"

import { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"

function VerifyContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const phoneParam = searchParams.get("phone") || ""
  const nextRoute = searchParams.get("next") || ""
  
  const [phone, setPhone] = useState(phoneParam)
  const [pin, setPin] = useState(["", "", "", "", "", ""])
  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")
  const [isVerified, setIsVerified] = useState(false)
  
  const supabase = createClient()

  useEffect(() => {
    if (!phone) {
      router.push("/login")
    }
  }, [phone, router])

  const handlePinChange = (index: number, value: string) => {
    if (value && !/^\d+$/.test(value)) return

    const newPin = [...pin]
    newPin[index] = value.slice(-1)
    setPin(newPin)
    
    if (errorMsg) setErrorMsg("")
    
    if (value && index < 5) {
      document.getElementById(`pin-${index + 1}`)?.focus()
    }
  }

  const handlePinKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === "Backspace" && !pin[index] && index > 0) {
      document.getElementById(`pin-${index - 1}`)?.focus()
    }
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    const fullPin = pin.join("")
    if (fullPin.length < 6) {
      setErrorMsg("Please enter the 6-digit code")
      return
    }

    setIsLoading(true)
    setErrorMsg("")
    
    const email = `user_${phone.replace('+', '')}@mizani.ke`
    const { error: verifyErr } = await supabase.auth.signInWithPassword({
      email,
      password: fullPin
    })
    
    if (verifyErr) {
      setErrorMsg("Wrong code")
      setIsLoading(false)
      return
    }

    const { data: { user: authUser } } = await supabase.auth.getUser()
    if (!authUser) {
      setErrorMsg("Wrong code")
      setIsLoading(false)
      return
    }

    // Success! Flip badge to VERIFIED
    setIsVerified(true)
    
    // Wait 1 second before redirect
    setTimeout(async () => {
      // If a specific next route is requested, prioritize it
      if (nextRoute && nextRoute.startsWith('/')) {
        router.push(nextRoute)
        return
      }

      const { data: profile } = await supabase
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .single()

      if (profile) {
        if (profile.role === 'lender') {
          router.push("/lender/dashboard")
        } else if (profile.role === 'admin') {
          router.push("/admin")
        } else if (profile.role === 'manufacturer') {
          router.push("/manufacturer/reports")
        } else if (profile.role === 'recycler') {
          router.push("/recycler/verify")
        } else {
          router.push("/dashboard")
        }
      } else {
        router.push("/onboarding/org")
      }
    }, 1000)
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6 bg-kraft">
      <div className="w-full max-w-[400px]">
        <div className="bg-kraft-dark/30 border border-ledger-ink/5 rounded-xl p-8 min-h-[450px] flex flex-col">
          <div className="text-center mb-10 flex justify-center">
            <Link href="/" className="hover:opacity-80 transition-opacity">
              <img src="/mizani-lockup.svg" alt="Mizani Logo" className="h-8" />
            </Link>
          </div>

          <form onSubmit={handleVerify} className="flex-1 flex flex-col">
            <div className="ticket-card px-5 pt-5 pb-6 relative overflow-hidden">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50 mb-1">
                    Verification ticket
                  </p>
                  <p className="font-serif text-base text-ledger-ink">Confirm it's you</p>
                </div>
                {/* Stamp Badge */}
                {isVerified ? (
                  <span className="stamp-badge border-bale-green text-bale-green rotate-[-5deg] scale-110 transition-all duration-300">
                    VERIFIED
                  </span>
                ) : (
                  <span className="stamp-badge stamp-badge--pending">
                    PENDING
                  </span>
                )}
              </div>

              <p className="text-xs text-ledger-ink/65 my-5 leading-relaxed">
                6-digit code sent to <span className="font-mono text-ledger-ink">+254 {phone}</span>
              </p>

              {/* 6-digit code input */}
              <div className="flex justify-center gap-2 mb-2">
                {pin.map((digit, idx) => (
                  <input
                    key={idx}
                    id={`pin-${idx}`}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    disabled={isVerified}
                    onChange={(e) => handlePinChange(idx, e.target.value)}
                    onKeyDown={(e) => handlePinKeyDown(e, idx)}
                    className={`w-10 h-12 border ${errorMsg ? 'border-scrap-rust focus:ring-scrap-rust' : 'border-ledger-ink/20'} rounded-md bg-transparent text-center font-mono text-xl text-ledger-ink focus:border-crate-blue focus:ring-1 focus:ring-crate-blue outline-none transition-all ${isVerified ? 'border-bale-green text-bale-green opacity-80' : ''}`}
                    autoFocus={idx === 0}
                  />
                ))}
              </div>
              
              {/* Optional Code Expired / Wrong Code text */}
              {errorMsg && (
                <p className="text-[11px] text-scrap-rust mt-2 font-mono text-center">{errorMsg}</p>
              )}

              <button 
                type="submit" 
                disabled={isLoading || isVerified}
                className={`w-full mt-6 h-11 text-white rounded-lg font-sans text-sm font-medium transition-colors disabled:opacity-70 ${isVerified ? 'bg-bale-green' : 'bg-crate-blue hover:bg-crate-blue-dark'}`}
              >
                {isVerified ? "Success!" : isLoading ? "Verifying..." : "Verify and continue"}
              </button>
            </div>
            
            <div className="mt-auto pt-6 text-center">
              <p className="text-[11px] text-ledger-ink/60">
                Didn't get a code? <Link href="/login" className="text-crate-blue font-medium hover:underline">Resend</Link>
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center p-6 bg-kraft font-mono text-sm">Loading...</div>}>
      <VerifyContent />
    </Suspense>
  )
}
