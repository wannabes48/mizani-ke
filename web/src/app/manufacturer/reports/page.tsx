"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { Loader2, Download, AlertTriangle, FileText, Plus } from "lucide-react"

export default function ManufacturerReportsPage() {
  const router = useRouter()
  const supabase = createClient()

  const [loading, setLoading] = useState(true)
  const [org, setOrg] = useState<any>(null)
  const [obligations, setObligations] = useState<any[]>([])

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

    // Load obligations and calculate live sums
    const { data: obs } = await supabase
      .from('epr_obligations')
      .select('*, material_types(display_name, code), collection_events(status, collection_event_items(quantity))')
      .eq('manufacturer_org_id', profile.organization_id)
      .order('period_start', { ascending: false })

    const processedObs = obs?.map(ob => {
      // Calculate reported sum
      // Only count items from 'verified' events
      let sum = 0
      ob.collection_events?.forEach((evt: any) => {
        if (evt.status === 'verified' && evt.collection_event_items) {
          evt.collection_event_items.forEach((item: any) => {
            sum += Number(item.quantity)
          })
        }
      })
      
      const obligated = Number(ob.obligated_quantity_kg)
      const progress = obligated > 0 ? (sum / obligated) * 100 : 0
      
      // Check if period is ending soon (e.g. less than 30 days)
      const daysLeft = Math.ceil((new Date(ob.period_end).getTime() - new Date().getTime()) / (1000 * 3600 * 24))
      const isShortfallRisk = progress < 100 && daysLeft < 30 && daysLeft >= 0

      return {
        ...ob,
        reported_quantity_kg: sum,
        progress_percentage: Math.min(progress, 100),
        is_shortfall_risk: isShortfallRisk,
        days_left: daysLeft
      }
    })

    setObligations(processedObs || [])
    setLoading(false)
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
            <Link href="/" className="hover:opacity-80 transition-opacity">
              <img src="/mizani-lockup.svg" alt="Mizani Logo" className="h-6" />
            </Link>
            <div className="border-l border-ledger-ink/20 pl-4">
              <h1 className="font-serif text-lg text-ledger-ink">Compliance Reports</h1>
              <p className="text-[10px] uppercase tracking-widest text-ledger-ink/50 font-mono">
                {org?.name}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Link 
              href="/manufacturer/obligations/new"
              className="text-xs bg-crate-blue text-white px-3 py-1.5 rounded flex items-center gap-1 hover:bg-crate-blue-dark transition-colors"
            >
              <Plus className="w-3 h-3" /> New Obligation
            </Link>
            <button 
              onClick={() => supabase.auth.signOut().then(() => router.push('/login'))}
              className="text-xs text-ledger-ink/60 hover:text-scrap-rust font-mono"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 pt-8 space-y-6">
        
        {obligations.length === 0 ? (
          <div className="bg-white border border-ledger-ink/10 border-dashed rounded-xl p-12 text-center">
            <FileText className="w-8 h-8 text-ledger-ink/20 mx-auto mb-3" />
            <h3 className="font-serif text-lg text-ledger-ink">No obligations declared</h3>
            <p className="text-sm text-ledger-ink/50 mt-1 mb-6">Declare an obligation to start tracking your EPR compliance.</p>
            <Link 
              href="/manufacturer/obligations/new"
              className="inline-flex h-10 px-6 bg-ledger-ink hover:bg-black text-white rounded font-sans text-sm font-medium transition-colors items-center"
            >
              Declare Obligation
            </Link>
          </div>
        ) : (
          <div className="grid gap-6">
            {obligations.map(ob => (
              <div key={ob.id} className="bg-white border border-ledger-ink/15 shadow-[0_4px_20px_rgba(0,0,0,0.02)] rounded-sm p-8 flex flex-col md:flex-row gap-8">
                
                {/* Left side: Register details */}
                <div className="flex-1 space-y-6">
                  <div>
                    <div className="flex items-center gap-3 mb-3">
                      <div className="h-6 px-2 bg-ledger-ink/5 border border-ledger-ink/10 flex items-center">
                        <span className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/70">Formal Register</span>
                      </div>
                      {ob.is_shortfall_risk && (
                        <div className="h-6 px-2 bg-scrap-rust/10 border border-scrap-rust/20 flex items-center text-scrap-rust gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          <span className="font-mono text-[10px] uppercase tracking-widest">Shortfall Risk</span>
                        </div>
                      )}
                    </div>
                    <h2 className="font-serif text-3xl text-ledger-ink tracking-tight">
                      {ob.material_types?.display_name} <span className="text-ledger-ink/40 font-mono text-xl">({ob.material_types?.code})</span>
                    </h2>
                    <p className="font-mono text-xs text-ledger-ink/60 mt-2">
                      Reporting Period: <span className="text-ledger-ink">{new Date(ob.period_start).toLocaleDateString()} &mdash; {new Date(ob.period_end).toLocaleDateString()}</span>
                    </p>
                  </div>
                  
                  {/* Progress Bar Area */}
                  <div>
                    <div className="flex justify-between items-end mb-2">
                      <div className="space-y-1">
                        <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50">Verified Volume</p>
                        <p className="font-mono text-2xl text-ledger-ink">
                          {ob.reported_quantity_kg.toLocaleString()} <span className="text-sm text-ledger-ink/50">kg</span>
                        </p>
                      </div>
                      <div className="text-right space-y-1">
                        <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50">Obligation Target</p>
                        <p className="font-mono text-base text-ledger-ink">
                          {parseFloat(ob.obligated_quantity_kg).toLocaleString()} <span className="text-[10px] text-ledger-ink/50">kg</span>
                        </p>
                      </div>
                    </div>
                    
                    <div className="h-3 w-full bg-ledger-ink/5 rounded-full overflow-hidden border border-ledger-ink/10">
                      <div 
                        className={`h-full rounded-full transition-all duration-1000 ${ob.is_shortfall_risk ? 'bg-scrap-rust' : 'bg-bale-green'}`}
                        style={{ width: `${ob.progress_percentage}%` }}
                      ></div>
                    </div>
                    
                    <div className="mt-2 text-right">
                      <p className="font-mono text-[10px] text-ledger-ink/50">
                        {ob.progress_percentage.toFixed(1)}% fulfilled
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right side: Action */}
                <div className="w-full md:w-48 flex flex-col justify-end pt-6 md:pt-0 border-t md:border-t-0 md:border-l border-ledger-ink/10 md:pl-8">
                  <Link 
                    href={`/manufacturer/reports/${ob.id}/export`}
                    className="w-full h-12 bg-white border border-ledger-ink/20 hover:border-ledger-ink text-ledger-ink rounded transition-all font-sans text-sm font-medium flex items-center justify-center gap-2 group shadow-sm"
                  >
                    <Download className="w-4 h-4 text-ledger-ink/50 group-hover:text-ledger-ink transition-colors" />
                    Export Report
                  </Link>
                  <p className="text-[9px] text-center text-ledger-ink/40 mt-3 font-mono leading-relaxed">
                    Generates official PDF/CSV manifest for NEMA submission
                  </p>
                </div>

              </div>
            ))}
          </div>
        )}

      </main>
    </div>
  )
}
