"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { Loader2, CheckCircle2, XCircle, LogOut } from "lucide-react"

export default function RecyclerVerifyPage() {
  const router = useRouter()
  const supabase = createClient()

  const [loading, setLoading] = useState(true)
  const [org, setOrg] = useState<any>(null)
  
  // Data
  const [pendingEvents, setPendingEvents] = useState<any[]>([])
  const [activeObligations, setActiveObligations] = useState<any[]>([])
  
  // Action State
  const [selectedObligations, setSelectedObligations] = useState<Record<string, string>>({})
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [justVerified, setJustVerified] = useState<string | null>(null)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push("/login?next=/recycler/verify")
      return
    }

    const { data: profile } = await supabase.from('users').select('organization_id, role').eq('id', user.id).single()
    if (!profile || profile.role !== 'recycler') {
      router.push("/dashboard")
      return
    }

    const { data: orgData } = await supabase.from('organizations').select('id, name').eq('id', profile.organization_id).single()
    setOrg(orgData)

    // Load pending events for this recycler
    const { data: events } = await supabase
      .from('collection_events')
      .select('*, seller_org:organizations!collection_events_seller_org_id_fkey(name), collection_event_items(quantity, unit_price, line_total, material_types(display_name, code))')
      .eq('buyer_org_id', profile.organization_id)
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      
    setPendingEvents(events || [])

    // Load active obligations this recycler is assigned to
    const { data: suppliers } = await supabase
      .from('epr_obligation_suppliers')
      .select('epr_obligations(*, organizations!epr_obligations_manufacturer_org_id_fkey(name), material_types(display_name))')
      .eq('recycler_org_id', profile.organization_id)

    const obligations = suppliers?.map((s: any) => s.epr_obligations) || []
    setActiveObligations(obligations)

    setLoading(false)
  }

  const handleVerify = async (eventId: string) => {
    setProcessingId(eventId)
    
    const obId = selectedObligations[eventId] || null
    
    try {
      const { error } = await supabase
        .from('collection_events')
        .update({ 
          status: 'verified',
          epr_obligation_id: obId
        })
        .eq('id', eventId)

      if (error) throw error

      setJustVerified(eventId)
      
      // Remove from list after short delay for animation
      setTimeout(() => {
        setPendingEvents(prev => prev.filter(e => e.id !== eventId))
        setJustVerified(null)
      }, 2000)

    } catch (err) {
      console.error("Verification failed", err)
      alert("Failed to verify event.")
    } finally {
      setProcessingId(null)
    }
  }

  const handleDispute = async (eventId: string) => {
    if (!confirm("Are you sure you want to dispute this manifest?")) return
    
    setProcessingId(eventId)
    try {
      const { error } = await supabase
        .from('collection_events')
        .update({ status: 'disputed' })
        .eq('id', eventId)

      if (error) throw error
      
      setPendingEvents(prev => prev.filter(e => e.id !== eventId))
    } catch (err) {
      console.error("Dispute failed", err)
      alert("Failed to dispute event.")
    } finally {
      setProcessingId(null)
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
      <header className="border-b border-ledger-ink/10 bg-white/40 sticky top-0 z-20 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-5 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:opacity-80 transition-opacity">
              <img src="/mizani-lockup.svg" alt="Mizani Logo" className="h-6" />
            </Link>
            <div className="border-l border-ledger-ink/20 pl-4">
              <h1 className="font-serif text-lg text-ledger-ink">Verification Queue</h1>
              <p className="text-[10px] uppercase tracking-widest text-ledger-ink/50 font-mono">
                {org?.name}
              </p>
            </div>
          </div>
          <button 
            onClick={() => supabase.auth.signOut().then(() => router.push('/login'))}
            className="text-xs text-ledger-ink/60 hover:text-scrap-rust font-mono flex items-center gap-1"
          >
            <LogOut className="w-3 h-3" /> Sign out
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 pt-8 space-y-6">
        <p className="text-sm text-ledger-ink/65 leading-relaxed">
          Pending collection manifests from aggregators. Verify receipt of these materials to release payment and optionally attribute the volume to a manufacturer's EPR obligation.
        </p>

        {pendingEvents.length === 0 ? (
          <div className="bg-white border border-ledger-ink/10 border-dashed rounded-xl p-12 text-center">
            <CheckCircle2 className="w-8 h-8 text-ledger-ink/20 mx-auto mb-3" />
            <h3 className="font-serif text-lg text-ledger-ink">All caught up</h3>
            <p className="text-sm text-ledger-ink/50 mt-1">There are no pending manifests to verify.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {pendingEvents.map(evt => {
              const isProcessing = processingId === evt.id
              const isVerified = justVerified === evt.id
              const totalKg = evt.collection_event_items?.reduce((sum: number, item: any) => sum + Number(item.quantity), 0) || 0

              return (
                <div key={evt.id} className={`ticket-card relative overflow-hidden transition-all duration-500 ${isVerified ? 'bg-bale-green/5 border-bale-green/30' : ''}`}>
                  <div className="p-6 md:p-8 flex flex-col md:flex-row gap-8">
                    
                    {/* Left: Manifest Details */}
                    <div className="flex-1 space-y-6">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50 mb-1">
                            Manifest #{evt.id.substring(0,8)}
                          </p>
                          <h3 className="font-serif text-2xl text-ledger-ink">{evt.seller_org?.name}</h3>
                          <p className="text-xs text-ledger-ink/60 mt-1">{new Date(evt.created_at).toLocaleString()}</p>
                        </div>
                        {isVerified && (
                          <span className="stamp-badge border-bale-green text-bale-green rotate-[-5deg] scale-110 shadow-sm bg-white">
                            VERIFIED
                          </span>
                        )}
                      </div>

                      <div className="bg-ledger-ink/5 rounded p-4">
                        <table className="w-full text-sm">
                          <thead className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/40 text-left border-b border-ledger-ink/10">
                            <tr>
                              <th className="pb-2 font-normal">Material</th>
                              <th className="pb-2 font-normal text-right">Qty (kg)</th>
                              <th className="pb-2 font-normal text-right">Value (KES)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-ledger-ink/5">
                            {evt.collection_event_items?.map((item: any) => (
                              <tr key={item.id}>
                                <td className="py-2 text-ledger-ink">{item.material_types?.display_name}</td>
                                <td className="py-2 text-right font-mono text-ledger-ink/70">{item.quantity}</td>
                                <td className="py-2 text-right font-mono text-ledger-ink/70">{(item.line_total / 100).toLocaleString()}</td>
                              </tr>
                            ))}
                            <tr>
                              <td className="pt-3 font-medium text-ledger-ink">Total</td>
                              <td className="pt-3 text-right font-mono font-medium text-ledger-ink">{totalKg.toLocaleString()}</td>
                              <td className="pt-3 text-right font-mono font-medium text-ledger-ink">{(evt.total_amount / 100).toLocaleString()}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      {evt.photo_url && (
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50 mb-2">Attached Receipt</p>
                          <a href={evt.photo_url} target="_blank" rel="noreferrer" className="text-crate-blue text-xs hover:underline flex items-center gap-1">
                            View attachment ↗
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Right: Actions */}
                    <div className={`w-full md:w-64 space-y-6 flex flex-col justify-center ${isVerified ? 'opacity-50 pointer-events-none' : ''}`}>
                      <div>
                        <label className="text-[10px] uppercase tracking-widest text-ledger-ink/60 font-mono mb-2 block">
                          EPR Attribution
                        </label>
                        <select 
                          value={selectedObligations[evt.id] || ""}
                          onChange={(e) => setSelectedObligations({...selectedObligations, [evt.id]: e.target.value})}
                          disabled={isProcessing || isVerified}
                          className="w-full bg-white border border-ledger-ink/15 focus:border-crate-blue rounded-lg px-3 h-12 outline-none font-sans text-xs text-ledger-ink"
                        >
                          <option value="">Unassigned (Pooled)</option>
                          {activeObligations.map(ob => (
                            <option key={ob.id} value={ob.id}>
                              {ob.organizations?.name} - {ob.material_types?.display_name}
                            </option>
                          ))}
                        </select>
                        <p className="text-[9px] text-ledger-ink/40 mt-1 leading-tight">
                          Select a manufacturer to credit this volume to their compliance target.
                        </p>
                      </div>

                      <div className="space-y-3 pt-4 border-t border-ledger-ink/10">
                        <button
                          onClick={() => handleVerify(evt.id)}
                          disabled={isProcessing || isVerified}
                          className="w-full h-12 bg-bale-green hover:bg-bale-green/90 text-white rounded-lg font-sans text-sm font-medium transition-colors disabled:opacity-70 flex items-center justify-center gap-2 shadow-sm"
                        >
                          {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <><CheckCircle2 className="w-4 h-4" /> Verify Receipt</>}
                        </button>
                        
                        <button
                          onClick={() => handleDispute(evt.id)}
                          disabled={isProcessing || isVerified}
                          className="w-full h-10 bg-transparent text-scrap-rust hover:bg-scrap-rust/5 rounded-lg font-sans text-sm font-medium transition-colors disabled:opacity-70 flex items-center justify-center gap-2"
                        >
                          <XCircle className="w-4 h-4" /> Dispute
                        </button>
                      </div>
                    </div>

                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
