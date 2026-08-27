"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { Loader2, ArrowLeft, Building2 } from "lucide-react"

export default function NewObligationPage() {
  const router = useRouter()
  const supabase = createClient()

  const [loading, setLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [org, setOrg] = useState<any>(null)
  
  // Reference Data
  const [materialTypes, setMaterialTypes] = useState<any[]>([])
  const [recyclers, setRecyclers] = useState<any[]>([])
  const [existingObligations, setExistingObligations] = useState<any[]>([])

  // Form State
  const [materialId, setMaterialId] = useState("")
  const [periodStart, setPeriodStart] = useState(`${new Date().getFullYear()}-01-01`)
  const [periodEnd, setPeriodEnd] = useState(`${new Date().getFullYear()}-12-31`)
  const [quantity, setQuantity] = useState("")
  const [selectedRecyclers, setSelectedRecyclers] = useState<string[]>([])
  
  const [errors, setErrors] = useState<{general?: string, quantity?: string, material?: string}>({})

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push("/login")
      return
    }

    const { data: profile } = await supabase.from('users').select('organization_id, role').eq('id', user.id).single()
    if (!profile || profile.role !== 'manufacturer') {
      router.push("/dashboard")
      return
    }

    const { data: orgData } = await supabase.from('organizations').select('id, name').eq('id', profile.organization_id).single()
    setOrg(orgData)

    const { data: mtData } = await supabase.from('material_types').select('*').order('display_name')
    setMaterialTypes(mtData || [])
    if (mtData && mtData.length > 0) setMaterialId(mtData[0].id)

    const { data: recData } = await supabase.from('organizations').select('id, name').eq('org_type', 'recycler').order('name')
    setRecyclers(recData || [])

    // Load existing obligations
    const { data: obs } = await supabase
      .from('epr_obligations')
      .select('*, material_types(display_name, code), epr_obligation_suppliers(recycler_org_id)')
      .eq('manufacturer_org_id', profile.organization_id)
      .order('period_start', { ascending: false })
    
    setExistingObligations(obs || [])
    setLoading(false)
  }

  const toggleRecycler = (id: string) => {
    if (selectedRecyclers.includes(id)) {
      setSelectedRecyclers(selectedRecyclers.filter(r => r !== id))
    } else {
      setSelectedRecyclers([...selectedRecyclers, id])
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!org) return
    
    const qty = parseFloat(quantity)
    if (isNaN(qty) || qty <= 0) {
      setErrors({ quantity: "Enter a valid quantity > 0" })
      return
    }
    if (!materialId) {
      setErrors({ material: "Select a material type" })
      return
    }

    setErrors({})
    setIsSubmitting(true)

    try {
      // 1. Create obligation
      const { data: obData, error: obErr } = await supabase
        .from('epr_obligations')
        .insert({
          manufacturer_org_id: org.id,
          material_type_id: materialId,
          period_start: periodStart,
          period_end: periodEnd,
          obligated_quantity_kg: qty
        })
        .select()
        .single()

      if (obErr) throw obErr

      // 2. Link recyclers
      if (selectedRecyclers.length > 0) {
        const suppliersToInsert = selectedRecyclers.map(rId => ({
          epr_obligation_id: obData.id,
          recycler_org_id: rId
        }))
        const { error: supErr } = await supabase.from('epr_obligation_suppliers').insert(suppliersToInsert)
        if (supErr) throw supErr
      }

      // Reload
      await loadData()
      
      // Reset form
      setQuantity("")
      setSelectedRecyclers([])
      setIsSubmitting(false)

    } catch (err: any) {
      setErrors({ general: err.message || "Failed to create obligation" })
      setIsSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-kraft">
        <Loader2 className="h-8 w-8 animate-spin text-ledger-ink/50" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-kraft flex flex-col pb-32">
      {/* Header */}
      <header className="border-b border-ledger-ink/10 bg-white/40 sticky top-0 z-20 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-5 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/manufacturer/reports" className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-ledger-ink/5 transition-colors">
              <ArrowLeft className="w-4 h-4 text-ledger-ink" />
            </Link>
            <div>
              <h1 className="font-serif text-lg text-ledger-ink">Declare Obligation</h1>
              <p className="text-[10px] uppercase tracking-widest text-ledger-ink/50 font-mono">
                {org?.name}
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 pt-8 space-y-12">
        
        {/* Form Section */}
        <section>
          {errors.general && (
            <div className="mb-6 bg-scrap-rust/10 border border-scrap-rust/20 text-scrap-rust px-4 py-3 rounded-lg text-sm text-center font-mono">
              {errors.general}
            </div>
          )}

          <div className="bg-white border border-ledger-ink/10 rounded-xl p-8 shadow-sm">
            <form onSubmit={handleSubmit} className="space-y-8">
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Left Column */}
                <div className="space-y-6">
                  <h2 className="font-serif text-xl text-ledger-ink border-b border-ledger-ink/10 pb-2">Details</h2>
                  
                  <div>
                    <label className="text-[11px] uppercase tracking-[0.1em] text-ledger-ink/60 font-mono mb-2 block">
                      Material Type
                    </label>
                    <select 
                      value={materialId}
                      onChange={(e) => setMaterialId(e.target.value)}
                      className="w-full bg-white border border-ledger-ink/15 focus:border-crate-blue rounded-lg px-3 h-12 outline-none font-sans text-sm text-ledger-ink"
                    >
                      {materialTypes.map(mt => (
                        <option key={mt.id} value={mt.id}>{mt.display_name} ({mt.code})</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[11px] uppercase tracking-[0.1em] text-ledger-ink/60 font-mono mb-2 block">
                        Period Start
                      </label>
                      <input 
                        type="date"
                        value={periodStart}
                        onChange={(e) => setPeriodStart(e.target.value)}
                        className="w-full bg-white border border-ledger-ink/15 focus:border-crate-blue rounded-lg px-3 h-12 outline-none font-sans text-sm text-ledger-ink"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] uppercase tracking-[0.1em] text-ledger-ink/60 font-mono mb-2 block">
                        Period End
                      </label>
                      <input 
                        type="date"
                        value={periodEnd}
                        onChange={(e) => setPeriodEnd(e.target.value)}
                        className="w-full bg-white border border-ledger-ink/15 focus:border-crate-blue rounded-lg px-3 h-12 outline-none font-sans text-sm text-ledger-ink"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] uppercase tracking-[0.1em] text-ledger-ink/60 font-mono mb-2 block">
                      Obligated Quantity (kg)
                    </label>
                    <input 
                      type="number" step="any" min="0"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      placeholder="e.g. 50000"
                      className="w-full bg-white border border-ledger-ink/15 focus:border-crate-blue rounded-lg px-3 h-12 outline-none font-mono text-sm text-ledger-ink"
                    />
                    {errors.quantity && <p className="text-[10px] text-scrap-rust mt-1.5 font-mono">{errors.quantity}</p>}
                  </div>
                </div>

                {/* Right Column: Suppliers */}
                <div className="space-y-6">
                  <div>
                    <h2 className="font-serif text-xl text-ledger-ink border-b border-ledger-ink/10 pb-2">Contracted Recyclers</h2>
                    <p className="text-xs text-ledger-ink/60 mt-2 leading-relaxed">
                      Select the certified recyclers you are working with. Only verified events from these facilities will count toward this obligation.
                    </p>
                  </div>

                  <div className="space-y-2 max-h-[240px] overflow-y-auto pr-2">
                    {recyclers.length === 0 && (
                      <p className="text-sm text-ledger-ink/40 italic">No recyclers registered on the platform yet.</p>
                    )}
                    {recyclers.map(r => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => toggleRecycler(r.id)}
                        className={`w-full text-left px-4 py-3 rounded-lg border text-sm transition-all flex items-center gap-3 ${
                          selectedRecyclers.includes(r.id)
                            ? 'border-crate-blue bg-crate-blue/5 text-crate-blue' 
                            : 'border-ledger-ink/10 bg-white text-ledger-ink hover:border-ledger-ink/30'
                        }`}
                      >
                        <Building2 className={`w-4 h-4 ${selectedRecyclers.includes(r.id) ? 'text-crate-blue' : 'text-ledger-ink/40'}`} />
                        <span className="font-medium flex-1">{r.name}</span>
                        {selectedRecyclers.includes(r.id) && (
                          <div className="w-4 h-4 rounded-full bg-crate-blue text-white flex items-center justify-center">
                            <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                              <path d="M1 4L3.5 6.5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-ledger-ink/5 flex justify-end">
                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="h-12 px-8 bg-crate-blue hover:bg-crate-blue-dark text-white rounded-lg font-sans text-sm font-medium transition-colors disabled:opacity-70 flex items-center justify-center"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Declare Obligation"}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* Existing Obligations */}
        <section>
          <h2 className="font-serif text-2xl text-ledger-ink mb-6">Active Declarations</h2>
          
          <div className="bg-white border border-ledger-ink/10 rounded-xl overflow-hidden shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-ledger-ink/5 font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50 border-b border-ledger-ink/10">
                <tr>
                  <th className="px-6 py-4 font-normal">Material</th>
                  <th className="px-6 py-4 font-normal">Period</th>
                  <th className="px-6 py-4 font-normal text-right">Target (kg)</th>
                  <th className="px-6 py-4 font-normal text-right">Suppliers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ledger-ink/5">
                {existingObligations.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-ledger-ink/40 italic">
                      No obligations declared yet.
                    </td>
                  </tr>
                ) : (
                  existingObligations.map(ob => (
                    <tr key={ob.id} className="hover:bg-ledger-ink/[0.02] transition-colors">
                      <td className="px-6 py-4">
                        <span className="font-medium text-ledger-ink">{ob.material_types?.display_name}</span>
                        <span className="ml-2 px-2 py-0.5 rounded bg-ledger-ink/5 text-[10px] font-mono text-ledger-ink/50 uppercase">
                          {ob.material_types?.code}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-ledger-ink/70 font-mono text-xs">
                        {new Date(ob.period_start).toLocaleDateString()} - {new Date(ob.period_end).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-right font-mono font-medium text-ledger-ink">
                        {parseFloat(ob.obligated_quantity_kg).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-right font-mono text-xs text-ledger-ink/60">
                        {ob.epr_obligation_suppliers?.length || 0} Facilities
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

      </main>
    </div>
  )
}
