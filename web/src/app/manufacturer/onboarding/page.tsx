"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { Loader2 } from "lucide-react"

export default function ManufacturerOnboardingPage() {
  const router = useRouter()
  const supabase = createClient()

  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  const [phone, setPhone] = useState("")
  const [userId, setUserId] = useState("")
  const [materialTypes, setMaterialTypes] = useState<any[]>([])
  
  // Form state
  const [orgName, setOrgName] = useState("")
  const [county, setCounty] = useState("")
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>([])
  
  // Errors
  const [errors, setErrors] = useState<{orgName?: string, county?: string, materials?: string, general?: string}>({})

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push("/login?next=/manufacturer/onboarding")
      return
    }

    // Check if they already have a profile
    const { data: profile } = await supabase.from('users').select('*').eq('id', user.id).single()
    if (profile) {
      router.push("/dashboard")
      return
    }

    const { data: mtData } = await supabase.from('material_types').select('*').order('display_name')
    setMaterialTypes(mtData || [])

    // Extract phone
    const rawEmail = user.email || ""
    const extractedPhone = rawEmail.replace("user_", "").replace("@mizani.ke", "")
    const formattedPhone = extractedPhone.startsWith("+") 
      ? extractedPhone 
      : extractedPhone.startsWith("254") 
        ? `+${extractedPhone}` 
        : `+254${extractedPhone}`

    setPhone(formattedPhone)
    setUserId(user.id)
    setIsLoading(false)
  }

  const handleMaterialToggle = (id: string) => {
    if (selectedMaterials.includes(id)) {
      setSelectedMaterials(selectedMaterials.filter(m => m !== id))
    } else {
      setSelectedMaterials([...selectedMaterials, id])
    }
    if (errors.materials) setErrors({...errors, materials: undefined})
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Validate
    const newErrors: any = {}
    if (!orgName.trim()) newErrors.orgName = "Organization name is required"
    if (!county.trim()) newErrors.county = "Please select a county"
    if (selectedMaterials.length === 0) newErrors.materials = "Select at least one material"
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }
    
    setErrors({})
    setIsSubmitting(true)
    
    try {
      // 1. Create Organization (manufacturer)
      const { data: orgData, error: orgErr } = await supabase
        .from('organizations')
        .insert({
          name: orgName.trim(),
          org_type: 'manufacturer',
          county: county,
          contact_phone: phone
        })
        .select()
        .single()

      if (orgErr) throw orgErr

      // 2. Create User Profile
      const { error: userErr } = await supabase
        .from('users')
        .insert({
          id: userId,
          phone_number: phone,
          full_name: `${orgName.trim()} Admin`,
          role: 'manufacturer',
          organization_id: orgData.id,
          is_verified: true
        })

      if (userErr) throw userErr

      // 3. Insert baseline obligations (0 kg) for the current year
      const currentYear = new Date().getFullYear()
      const obligationsToInsert = selectedMaterials.map(matId => ({
        manufacturer_org_id: orgData.id,
        material_type_id: matId,
        period_start: `${currentYear}-01-01`,
        period_end: `${currentYear}-12-31`,
        obligated_quantity_kg: 0
      }))

      const { error: obErr } = await supabase.from('epr_obligations').insert(obligationsToInsert)
      if (obErr) throw obErr

      // Redirect to Manufacturer reports dashboard
      router.push("/manufacturer/reports")
      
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
      <div className="w-full max-w-[450px]">
        <div className="bg-kraft-dark/30 border border-ledger-ink/5 rounded-xl p-8 flex flex-col">
          <div className="text-center mb-8 flex justify-center">
            <Link href="/" className="hover:opacity-80 transition-opacity">
              <img src="/mizani-lockup.svg" alt="Mizani Logo" className="h-8" />
            </Link>
          </div>
          
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col">
            <p className="font-serif text-xl text-ledger-ink mb-2">Manufacturer Registration</p>
            <p className="text-sm text-ledger-ink/65 mb-8 leading-relaxed">
              Register your organization to track EPR compliance.
            </p>

            {errors.general && (
              <div className="mb-6 bg-scrap-rust/10 border border-scrap-rust/20 text-scrap-rust px-4 py-3 rounded-lg text-xs text-center font-mono">
                {errors.general}
              </div>
            )}

            <div className="space-y-5">
              {/* Org Name */}
              <div>
                <label className="text-[11px] uppercase tracking-[0.1em] text-ledger-ink/60 font-mono mb-2 block">
                  Organization Name
                </label>
                <input 
                  type="text" 
                  value={orgName}
                  onChange={(e) => {
                    setOrgName(e.target.value)
                    if (errors.orgName) setErrors({...errors, orgName: undefined})
                  }}
                  className={`w-full bg-white border ${errors.orgName ? 'border-scrap-rust' : 'border-ledger-ink/15 focus:border-crate-blue'} rounded-lg px-3 h-12 outline-none font-sans text-sm text-ledger-ink transition-all`}
                />
                {errors.orgName && <p className="text-[10px] text-scrap-rust mt-1.5 font-mono">{errors.orgName}</p>}
              </div>

              {/* County */}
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
                  className={`w-full bg-white border ${errors.county ? 'border-scrap-rust' : 'border-ledger-ink/15 focus:border-crate-blue'} rounded-lg px-3 h-12 outline-none font-sans text-sm text-ledger-ink transition-all appearance-none`}
                >
                  <option value="" disabled>Select a county</option>
                  <option value="Nairobi">Nairobi</option>
                  <option value="Mombasa">Mombasa</option>
                  <option value="Kisumu">Kisumu</option>
                  <option value="Nakuru">Nakuru</option>
                </select>
                {errors.county && <p className="text-[10px] text-scrap-rust mt-1.5 font-mono">{errors.county}</p>}
              </div>

              {/* Materials Multi-select */}
              <div className="pt-2">
                <label className="text-[11px] uppercase tracking-[0.1em] text-ledger-ink/60 font-mono mb-3 block">
                  Obligated Material Categories
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {materialTypes.map(mt => {
                    const isSelected = selectedMaterials.includes(mt.id)
                    return (
                      <button
                        key={mt.id}
                        type="button"
                        onClick={() => handleMaterialToggle(mt.id)}
                        className={`text-left px-3 py-2 rounded-lg border text-sm transition-all flex items-center justify-between ${
                          isSelected 
                            ? 'border-crate-blue bg-crate-blue/5 text-crate-blue' 
                            : 'border-ledger-ink/10 bg-white text-ledger-ink hover:border-ledger-ink/30'
                        }`}
                      >
                        <span className="font-medium">{mt.display_name}</span>
                        {isSelected && (
                          <div className="w-4 h-4 rounded-full bg-crate-blue text-white flex items-center justify-center">
                            <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                              <path d="M1 4L3.5 6.5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          </div>
                        )}
                      </button>
                    )
                  })}
                </div>
                {errors.materials && <p className="text-[10px] text-scrap-rust mt-2 font-mono">{errors.materials}</p>}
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
                  Creating Account...
                </>
              ) : "Register Manufacturer"}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
