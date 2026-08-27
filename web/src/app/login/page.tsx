"use client"

import { useState, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"

function LoginContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextRoute = searchParams.get("next") || ""
  
  const [phone, setPhone] = useState("")
  const [errorMsg, setErrorMsg] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  
  const supabase = createClient()

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (phone.length < 8) {
      setErrorMsg("Invalid phone format")
      return
    }
    setIsLoading(true)
    setErrorMsg("")
    
    // Format to E.164
    let formattedPhone = phone.trim().replace(/\s+/g, '')
    if (formattedPhone.startsWith('0')) {
      formattedPhone = `+254${formattedPhone.substring(1)}`
    } else if (formattedPhone.startsWith('254')) {
      formattedPhone = `+${formattedPhone}`
    } else if (formattedPhone.startsWith('7') || formattedPhone.startsWith('1')) {
      formattedPhone = `+254${formattedPhone}`
    } else if (!formattedPhone.startsWith('+')) {
      formattedPhone = `+${formattedPhone}`
    }

    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: formattedPhone })
      })

      if (!res.ok) {
        const errorData = await res.json()
        throw new Error(errorData.error || 'Failed to send verification code.')
      }

      let nextUrl = `/verify?phone=${encodeURIComponent(formattedPhone)}`
      if (nextRoute) {
        nextUrl += `&next=${encodeURIComponent(nextRoute)}`
      }
      router.push(nextUrl)
    } catch (err: any) {
      setErrorMsg(err.message)
    } finally {
      setIsLoading(false)
    }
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
          
          <form onSubmit={handlePhoneSubmit} className="flex-1 flex flex-col">
            <p className="font-serif text-xl text-ledger-ink mb-2">Sign in</p>
            <p className="text-sm text-ledger-ink/65 mb-8 leading-relaxed">
              Enter your phone number to continue. We'll send a code to verify it's you.
            </p>

            <div className="relative">
              <label className="text-[11px] uppercase tracking-[0.1em] text-ledger-ink/60 font-mono mb-2 block">
                Phone number
              </label>
              
              <div className={`flex items-center bg-white border ${errorMsg ? 'border-scrap-rust ring-1 ring-scrap-rust/20' : 'border-ledger-ink/15 focus-within:ring-2 focus-within:ring-crate-blue/20 focus-within:border-crate-blue'} rounded-lg px-3 h-12 transition-all`}>
                <span className="font-mono text-sm text-ledger-ink mr-2">+254</span>
                <span className="w-px h-5 bg-ledger-ink/20 mr-2.5"></span>
                <input 
                  type="text" 
                  placeholder="712 345 678" 
                  className="border-none outline-none bg-transparent font-mono text-sm text-ledger-ink w-full"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value)
                    if (errorMsg) setErrorMsg("")
                  }}
                  autoFocus
                />
              </div>
              {errorMsg && (
                <p className="text-xs text-scrap-rust mt-2 font-mono">{errorMsg}</p>
              )}
            </div>

            <button 
              type="submit" 
              disabled={isLoading}
              className="w-full mt-8 h-12 bg-crate-blue hover:bg-crate-blue-dark text-white rounded-lg font-sans text-sm font-medium transition-colors disabled:opacity-70"
            >
              {isLoading ? 'Sending...' : 'Send code'}
            </button>

            <div className="mt-auto pt-6 border-t border-dashed border-ledger-ink/20 flex justify-center items-center">
              <span className="text-xs text-ledger-ink/60">
                New organization? <span className="text-crate-blue font-medium cursor-pointer" onClick={() => document.querySelector('input')?.focus()}>Enter your phone above to start</span>
              </span>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-kraft font-mono text-sm">Loading...</div>}>
      <LoginContent />
    </Suspense>
  )
}
