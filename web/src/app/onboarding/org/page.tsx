"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { Loader2 } from "lucide-react"

export default function OnboardingOrgPage() {
  const router = useRouter()
  const supabase = createClient()

  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  const [phone, setPhone] = useState("")
  const [userId, setUserId] = useState("")
  
  // Form state
  const [accountType, setAccountType] = useState("aggregator")
  const [orgName, setOrgName] = useState("")
  const [county, setCounty] = useState("")
  
  // Errors
  const [errors, setErrors] = useState<{orgName?: string, county?: string, general?: string}>({})

  useEffect(() => {
    checkUser()
  }, [])

  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push("/login")
      return
    }

    // Check if they already have a profile
    const { data: profile } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single()

    if (profile) {
      router.push("/dashboard")
      return
    }

    // Extract phone from the fake email we use for mock OTP
    const rawEmail = user.email || ""
    const extractedPhone = rawEmail.replace("user_", "").replace("@mizani.ke", "")
    
    // Add + if it's missing (it usually has no + because we stripped it)
    const formattedPhone = extractedPhone.startsWith("+") 
      ? extractedPhone 
      : extractedPhone.startsWith("254") 
        ? `+${extractedPhone}` 
        : `+254${extractedPhone}`

    setPhone(formattedPhone)
    setUserId(user.id)
    setIsLoading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Validate
    const newErrors: any = {}
    if (!orgName.trim()) newErrors.orgName = "Organization name is required"
    if (!county.trim()) newErrors.county = "Please select a county"
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }
    
    setErrors({})
    setIsSubmitting(true)
    
    try {
      // Create Organization
      const { data: orgData, error: orgErr } = await supabase
        .from('organizations')
        .insert({
          name: orgName.trim(),
          org_type: accountType,
          county: county,
          contact_phone: phone
        })
        .select()
        .single()

      if (orgErr) throw orgErr

      // Create User Profile attached to this Org
      const { error: userErr } = await supabase
        .from('users')
        .insert({
          id: userId,
          phone_number: phone,
          full_name: `${orgName.trim()} Admin`, // Default name
          role: accountType === 'lender' ? 'lender' : accountType === 'recycler' ? 'recycler' : 'aggregator_owner',
          organization_id: orgData.id,
          is_verified: true
        })

      if (userErr) throw userErr

      // If Lender, initialize their lender_account record
      if (accountType === 'lender') {
        const { error: lenderErr } = await supabase
          .from('lender_accounts')
          .insert({
            organization_id: orgData.id,
            api_key_hash: 'demo_hash_' + Date.now()
          })
          
        if (lenderErr) throw lenderErr
      }

      // Redirect to their respective dashboard
      if (accountType === 'lender') {
        router.push("/lender/lookup")
      } else if (accountType === 'recycler') {
        router.push("/recycler/verify")
      } else {
        router.push("/dashboard")
      }
      
    } catch (err: any) {
      setErrors({ general: err.message || "Failed to create organization" })
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-kraft">
        <Loader2 className="h-8 w-8 animate-spin text-ledger-ink/50" />
      </div>
    )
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
          
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col">
            <p className="font-serif text-xl text-ledger-ink mb-2">Register Organization</p>
            <p className="text-sm text-ledger-ink/65 mb-8 leading-relaxed">
              Complete your profile to access the platform.
            </p>

            {errors.general && (
              <div className="mb-6 bg-scrap-rust/10 border border-scrap-rust/20 text-scrap-rust px-4 py-3 rounded-lg text-xs text-center font-mono">
                {errors.general}
              </div>
            )}

            <div className="space-y-5">
              {/* Account Type */}
              <div className="grid grid-cols-3 gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => setAccountType('aggregator')}
                  className={`h-10 flex items-center justify-center rounded-lg border text-xs font-medium transition-all ${
                    accountType === 'aggregator' 
                      ? 'border-crate-blue bg-crate-blue/5 text-crate-blue ring-1 ring-crate-blue/20' 
                      : 'border-ledger-ink/10 bg-white text-ledger-ink/60 hover:border-ledger-ink/30'
                  }`}
                >
                  Aggregator
                </button>
                <button
                  type="button"
                  onClick={() => setAccountType('recycler')}
                  className={`h-10 flex items-center justify-center rounded-lg border text-xs font-medium transition-all ${
                    accountType === 'recycler' 
                      ? 'border-crate-blue bg-crate-blue/5 text-crate-blue ring-1 ring-crate-blue/20' 
                      : 'border-ledger-ink/10 bg-white text-ledger-ink/60 hover:border-ledger-ink/30'
                  }`}
                >
                  Recycler
                </button>
                <button
                  type="button"
                  onClick={() => setAccountType('lender')}
                  className={`h-10 flex items-center justify-center rounded-lg border text-xs font-medium transition-all ${
                    accountType === 'lender' 
                      ? 'border-crate-blue bg-crate-blue/5 text-crate-blue ring-1 ring-crate-blue/20' 
                      : 'border-ledger-ink/10 bg-white text-ledger-ink/60 hover:border-ledger-ink/30'
                  }`}
                >
                  Lender
                </button>
              </div>

              {/* Phone (Prefilled & Disabled) */}
              <div>
                <label className="text-[11px] uppercase tracking-[0.1em] text-ledger-ink/60 font-mono mb-2 block">
                  Contact Phone
                </label>
                <div className="flex items-center bg-white/50 border border-ledger-ink/10 rounded-lg px-3 h-12">
                  <input 
                    type="text" 
                    value={phone}
                    disabled
                    className="border-none outline-none bg-transparent font-mono text-sm text-ledger-ink/60 w-full"
                  />
                </div>
              </div>

              {/* Org Name */}
              <div>
                <label className="text-[11px] uppercase tracking-[0.1em] text-ledger-ink/60 font-mono mb-2 block">
                  Organization Name
                </label>
                <input 
                  type="text" 
                  placeholder="e.g. Nairobi Scrap Dealers" 
                  value={orgName}
                  onChange={(e) => {
                    setOrgName(e.target.value)
                    if (errors.orgName) setErrors({...errors, orgName: undefined})
                  }}
                  className={`w-full bg-white border ${errors.orgName ? 'border-scrap-rust ring-1 ring-scrap-rust/20' : 'border-ledger-ink/15 focus:ring-2 focus:ring-crate-blue/20 focus:border-crate-blue'} rounded-lg px-3 h-12 outline-none font-sans text-sm text-ledger-ink transition-all`}
                />
                {errors.orgName && (
                  <p className="text-[10px] text-scrap-rust mt-1.5 font-mono">{errors.orgName}</p>
                )}
              </div>

              {/* County Select */}
              <div>
                <label className="text-[11px] uppercase tracking-[0.1em] text-ledger-ink/60 font-mono mb-2 block">
                  County
                </label>
                <select 
                  value={county}
                  onChange={(e) => {
                    setCounty(e.target.value)
                    if (errors.county) setErrors({...errors, county: undefined})
                  }}
                  className={`w-full bg-white border ${errors.county ? 'border-scrap-rust ring-1 ring-scrap-rust/20' : 'border-ledger-ink/15 focus:ring-2 focus:ring-crate-blue/20 focus:border-crate-blue'} rounded-lg px-3 h-12 outline-none font-sans text-sm text-ledger-ink transition-all appearance-none`}
                >
                  <option value="" disabled>Select a county</option>
                  <option value="Nairobi">Nairobi</option>
                  <option value="Mombasa">Mombasa</option>
                  <option value="Kisumu">Kisumu</option>
                  <option value="Nakuru">Nakuru</option>
                  <option value="Kiambu">Kiambu</option>
                  <option value="Machakos">Machakos</option>
                  <option value="Kajiado">Kajiado</option>
                </select>
                {errors.county && (
                  <p className="text-[10px] text-scrap-rust mt-1.5 font-mono">{errors.county}</p>
                )}
              </div>
            </div>

            <button 
              type="submit" 
              disabled={isSubmitting}
              className="w-full mt-10 h-12 bg-crate-blue hover:bg-crate-blue-dark text-white rounded-lg font-sans text-sm font-medium transition-colors disabled:opacity-70 flex items-center justify-center"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : "Complete Registration"}
            </button>
            
            <div className="mt-6 pt-6 border-t border-dashed border-ledger-ink/20 flex justify-center items-center">
              <span className="text-xs text-ledger-ink/60">
                Are you a manufacturer? <Link href="/manufacturer/onboarding" className="text-crate-blue font-medium hover:underline">Register your EPR obligations</Link>
              </span>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
