"use client"

import { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { Loader2, ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react"

function OfferForm() {
  const supabase = createClient()
  const router = useRouter()
  const searchParams = useSearchParams()
  
  const orgId = searchParams.get('org_id')
  const scoreId = searchParams.get('score_id')
  
  const [lenderAcctId, setLenderAcctId] = useState<string | null>(null)
  const [lenderOrgName, setLenderOrgName] = useState<string>("")
  const [targetOrg, setTargetOrg] = useState<any>(null)
  
  const [offerAmount, setOfferAmount] = useState("")
  const [interestBps, setInterestBps] = useState("")
  const [termDays, setTermDays] = useState("30")
  
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!orgId) {
      router.push('/lender/lookup')
      return
    }
    loadData()
  }, [orgId])

  const loadData = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: profile } = await supabase.from('users').select('*').eq('id', user.id).single()
    if (!profile || profile.role !== 'lender') return

    // Get lender details
    const { data: lOrg } = await supabase.from('organizations').select('name').eq('id', profile.organization_id).single()
    if (lOrg) setLenderOrgName(lOrg.name)

    const { data: acct } = await supabase.from('lender_accounts').select('id').eq('organization_id', profile.organization_id).single()
    if (acct) setLenderAcctId(acct.id)

    // Get target aggregator
    const { data: tOrg } = await supabase.from('organizations').select('name, contact_phone').eq('id', orgId).single()
    if (tOrg) setTargetOrg(tOrg)
  }

  const handleMakeOffer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!lenderAcctId || !orgId || !scoreId) return
    
    setIsSubmitting(true)
    setError("")
    
    try {
      const { error: insertErr } = await supabase.from('financing_offers').insert({
        lender_account_id: lenderAcctId,
        organization_id: orgId,
        credit_score_id: scoreId,
        offer_amount: parseInt(offerAmount) * 100, // KES cents
        interest_rate_bps: parseInt(interestBps),
        term_days: parseInt(termDays)
      })

      if (insertErr) throw insertErr
      
      alert("Formal financing offer issued successfully.")
      router.push('/lender/lookup')
      
    } catch (err: any) {
      setError(err.message)
      setIsSubmitting(false)
    }
  }

  if (!targetOrg) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-ledger-ink/20" />
      </div>
    )
  }

  return (
    <div className="bg-white border border-ledger-ink/15 shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-10 md:p-14 rounded-sm relative max-w-3xl mx-auto mt-12">
      <div className="border-b-2 border-ledger-ink pb-6 mb-8 flex justify-between items-end">
        <div>
          <div className="flex items-center gap-2 mb-3 text-ledger-ink/50">
            <ShieldCheck className="w-4 h-4" />
            <span className="font-mono text-[10px] uppercase tracking-widest">Formal Offer Issuance</span>
          </div>
          <h2 className="font-serif text-3xl text-ledger-ink tracking-tight">Draft Financing Term Sheet</h2>
        </div>
      </div>

      <div className="mb-8 p-4 bg-ledger-ink/5 border border-ledger-ink/10 flex justify-between items-center">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50 mb-1">Target Aggregator</p>
          <p className="font-medium text-ledger-ink text-lg">{targetOrg.name}</p>
        </div>
        <div className="text-right">
          <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50 mb-1">Phone</p>
          <p className="font-mono text-ledger-ink">{targetOrg.contact_phone}</p>
        </div>
      </div>

      <form onSubmit={handleMakeOffer} className="space-y-8">
        
        <div className="space-y-2">
          <label className="font-mono text-[11px] uppercase tracking-widest text-ledger-ink/60">Total Principal (KES)</label>
          <input 
            type="number" 
            required 
            placeholder="e.g. 500000"
            className="w-full h-14 bg-transparent border-b border-ledger-ink/20 focus:border-crate-blue outline-none font-mono text-2xl text-ledger-ink placeholder:text-ledger-ink/20 transition-colors"
            value={offerAmount} 
            onChange={e => setOfferAmount(e.target.value)} 
          />
        </div>

        <div className="grid grid-cols-2 gap-8">
          <div className="space-y-2">
            <label className="font-mono text-[11px] uppercase tracking-widest text-ledger-ink/60">Interest Rate (BPS)</label>
            <input 
              type="number" 
              required 
              placeholder="e.g. 1500 for 15%"
              className="w-full h-14 bg-transparent border-b border-ledger-ink/20 focus:border-crate-blue outline-none font-mono text-xl text-ledger-ink placeholder:text-ledger-ink/20 transition-colors"
              value={interestBps} 
              onChange={e => setInterestBps(e.target.value)} 
            />
            <p className="text-[10px] text-ledger-ink/40 font-mono mt-1">100 basis points = 1%</p>
          </div>
          
          <div className="space-y-2">
            <label className="font-mono text-[11px] uppercase tracking-widest text-ledger-ink/60">Term Length (Days)</label>
            <input 
              type="number" 
              required 
              placeholder="e.g. 30"
              className="w-full h-14 bg-transparent border-b border-ledger-ink/20 focus:border-crate-blue outline-none font-mono text-xl text-ledger-ink placeholder:text-ledger-ink/20 transition-colors"
              value={termDays} 
              onChange={e => setTermDays(e.target.value)} 
            />
          </div>
        </div>

        {error && (
          <div className="p-3 bg-scrap-rust/5 border border-scrap-rust/20 text-scrap-rust rounded text-sm font-mono text-center">
            {error}
          </div>
        )}

        <div className="pt-6 border-t border-dashed border-ledger-ink/10 flex justify-end gap-4">
          <Link 
            href="/lender/lookup"
            className="h-12 px-6 flex items-center justify-center text-ledger-ink/60 hover:text-ledger-ink font-sans text-sm font-medium transition-colors"
          >
            Cancel
          </Link>
          <button 
            type="submit" 
            disabled={isSubmitting}
            className="group h-12 px-8 bg-ledger-ink hover:bg-black text-white rounded font-sans text-sm font-medium transition-colors disabled:opacity-70 flex items-center gap-2"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                Issue Formal Term Sheet
                <ArrowRight className="w-4 h-4 text-white/50 group-hover:text-white transition-colors" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  )
}

export default function NewOfferPage() {
  const router = useRouter()
  const supabase = createClient()
  
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-ledger-ink/10 bg-white">
        <div className="max-w-4xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/lender/lookup" className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-ledger-ink/5 transition-colors">
              <ArrowLeft className="w-4 h-4 text-ledger-ink" />
            </Link>
            <span className="font-serif text-lg tracking-[0.1em] text-ledger-ink">MIZANI <span className="text-ledger-ink/40 font-sans tracking-normal ml-2">Underwriting</span></span>
          </div>
          <button 
            onClick={() => supabase.auth.signOut().then(() => router.push('/login'))}
            className="text-xs text-ledger-ink/60 hover:text-scrap-rust font-mono"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="px-6 pb-20">
        <Suspense fallback={
          <div className="flex h-[400px] items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-ledger-ink/20" />
          </div>
        }>
          <OfferForm />
        </Suspense>
      </main>
    </div>
  )
}
