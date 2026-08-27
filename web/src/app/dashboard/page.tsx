"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Plus, Trash2, TrendingUp, Wallet, CheckCircle2, AlertCircle, Clock } from "lucide-react"
import { MizaniProgressIndicator, ProgressStep } from "@/components/MizaniProgressIndicator"

// A simple loading skeleton shaped like a ticket card
function TicketSkeleton() {
  return (
    <div className="ticket-card px-5 pt-5 pb-6 animate-pulse">
      <div className="flex justify-between items-start mb-4">
        <div className="space-y-2">
          <div className="h-3 w-24 bg-ledger-ink/10 rounded"></div>
          <div className="h-5 w-40 bg-ledger-ink/10 rounded"></div>
        </div>
        <div className="h-6 w-20 bg-ledger-ink/10 rounded-full"></div>
      </div>
      <div className="bg-kraft-dark/30 rounded p-3 space-y-2 mb-3">
        <div className="h-4 w-full bg-ledger-ink/5 rounded"></div>
        <div className="h-4 w-3/4 bg-ledger-ink/5 rounded"></div>
      </div>
      <div className="flex justify-between items-end mt-4">
        <div className="h-4 w-16 bg-ledger-ink/10 rounded"></div>
        <div className="h-6 w-24 bg-ledger-ink/10 rounded"></div>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const router = useRouter()
  const supabase = createClient()
  
  const [loading, setLoading] = useState(true)
  const [org, setOrg] = useState<any>(null)
  const [score, setScore] = useState<number | null>(null)
  const [events, setEvents] = useState<any[]>([])
  const [walletBalance, setWalletBalance] = useState<number>(0)
  const [pendingOffers, setPendingOffers] = useState<any[]>([])
  const [progressStep, setProgressStep] = useState<ProgressStep>(0)

  useEffect(() => {
    loadDashboardData()
  }, [])

  const loadDashboardData = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push("/login")
      return
    }

    // Get user profile
    const { data: profile } = await supabase.from('users').select('*').eq('id', user.id).single()
    if (!profile) {
      router.push("/login")
      return
    }

    // Get Organization
    const { data: orgData } = await supabase.from('organizations').select('*').eq('id', profile.organization_id).single()
    setOrg(orgData)

    // Get Score
    const { data: scoreData } = await supabase.from('credit_scores').select('score').eq('organization_id', profile.organization_id).eq('is_current', true).single()
    setScore(scoreData?.score ?? 0)

    // Get Events
    const { data: eventsData } = await supabase
      .from('collection_events')
      .select('*, collection_event_items(quantity, unit_price, material_types(code)), organizations!collection_events_buyer_org_id_fkey(name)')
      .eq('seller_org_id', profile.organization_id)
      .order('created_at', { ascending: false })
      .limit(10)
    setEvents(eventsData || [])

    // Get Ledger Balance
    const { data: txns } = await supabase
      .from('ledger_transactions')
      .select('direction, amount')
      .eq('organization_id', profile.organization_id)
    
    let balance = 0
    if (txns) {
      balance = txns.reduce((acc, txn) => txn.direction === 'credit' ? acc + txn.amount : acc - txn.amount, 0)
    }
    setWalletBalance(balance)

    // Get Pending Financing Offers
    const { data: offers } = await supabase
      .from('financing_offers')
      .select('*, lender_accounts(organizations(name))')
      .eq('organization_id', profile.organization_id)
      
    setPendingOffers(offers?.filter(o => o.status === 'pending') || [])

    // Compute active step
    let step: ProgressStep = 0
    if (eventsData && eventsData.length > 0) step = 1 // Collect (1 step done)
    if (scoreData?.score && scoreData.score > 0) step = 2 // Score (2 steps done)
    if (offers && offers.some(o => o.status === 'accepted')) step = 3 // Comply (3 steps done)
    
    setProgressStep(step)
    setLoading(false)
  }

  const handleOfferResponse = async (offerId: string, accept: boolean) => {
    try {
      const { error } = await supabase
        .from('financing_offers')
        .update({ 
          status: accept ? 'accepted' : 'declined',
          responded_at: new Date().toISOString()
        })
        .eq('id', offerId)
        
      if (error) throw error
      
      // Remove from UI
      setPendingOffers(prev => prev.filter(o => o.id !== offerId))
      
      alert(accept ? 'Offer accepted! The lender will disburse funds shortly.' : 'Offer declined.')
    } catch (err: any) {
      alert("Failed to respond to offer: " + err.message)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'verified':
        return <span className="stamp-badge border-bale-green text-bale-green rotate-[-2deg]">VERIFIED</span>
      case 'disputed':
        return <span className="stamp-badge border-scrap-rust text-scrap-rust rotate-[2deg]">DISPUTED</span>
      case 'pending':
      default:
        return <span className="stamp-badge stamp-badge--pending rotate-[-1deg]">PENDING</span>
    }
  }

  return (
    <div className="min-h-screen bg-kraft pb-20">
      {/* Top Header */}
      <header className="border-b border-ledger-ink/10 bg-white/40 sticky top-0 z-10 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {/* The Lockup Asset */}
            <img src="/mizani-lockup.svg" alt="Mizani Logo" className="h-6" />
            <div className="flex flex-col border-l border-ledger-ink/20 pl-4 ml-2">
              <span className="text-[10px] uppercase tracking-widest text-ledger-ink/50 font-mono">
                {loading ? "Loading..." : org?.name}
              </span>
            </div>
          </div>
          <button 
            onClick={() => supabase.auth.signOut().then(() => router.push('/login'))}
            className="text-xs text-ledger-ink/60 hover:text-scrap-rust font-mono"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 pt-8 space-y-8">
        
        {/* Top Band: Hero Block */}
        <section className="bg-kraft-dark/30 border border-ledger-ink/5 rounded-2xl p-6 relative overflow-hidden">
          {/* Decorative background circle */}
          <div className="absolute -right-20 -top-20 w-64 h-64 bg-crate-blue/5 rounded-full blur-3xl pointer-events-none"></div>
          
          {/* Progress Indicator (Full width above score/wallet) */}
          <div className="mb-8 border-b border-ledger-ink/5 pb-8 flex justify-center">
            <MizaniProgressIndicator className="w-full max-w-sm" activeStep={progressStep} />
          </div>

          <div className="flex flex-col md:flex-row gap-6 md:items-end justify-between relative z-10">
            {/* Score Area */}
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-ledger-ink/60 mb-2 flex items-center gap-2">
                Current Trust Score
                <Link href="/dashboard/score" className="text-crate-blue hover:underline lowercase tracking-normal">view factors</Link>
              </p>
              <div className="flex items-end gap-4">
                <Link href="/dashboard/score">
                  <h2 className="text-7xl font-sans font-bold text-crate-blue leading-none tracking-tight hover:opacity-80 transition-opacity">
                    {loading ? "--" : (score || "0")}
                  </h2>
                </Link>
                {score !== null && score > 0 && (
                  <div className="flex items-center text-bale-green text-sm font-medium pb-2">
                    <TrendingUp className="w-4 h-4 mr-1" />
                    <span>Consistent volume</span>
                  </div>
                )}
              </div>
            </div>

            {/* Wallet Area & CTA */}
            <div className="flex flex-col gap-4">
              <Link href="/dashboard/wallet" className="flex items-center gap-3 p-3 rounded-lg bg-white/60 border border-ledger-ink/10 hover:border-crate-blue/30 transition-colors group">
                <div className="bg-crate-blue/10 p-2 rounded-md text-crate-blue group-hover:bg-crate-blue group-hover:text-white transition-colors">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50 mb-0.5">Wallet Balance</p>
                  <p className="font-mono text-lg font-medium text-ledger-ink">
                    KES {loading ? "--" : (walletBalance / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
              </Link>

              <Link 
                href="/dashboard/log"
                className="h-12 px-6 bg-crate-blue hover:bg-crate-blue-dark text-white rounded-lg font-sans text-sm font-medium transition-colors shadow-sm flex items-center justify-center gap-2 w-full"
              >
                <Plus className="w-4 h-4" /> Log a collection
              </Link>
            </div>
          </div>
        </section>

        {/* Pending Financing Offers */}
        {pendingOffers.length > 0 && (
          <section className="space-y-4">
            <h3 className="font-serif text-lg text-ledger-ink">Financing Offers</h3>
            <div className="space-y-4">
              {pendingOffers.map(offer => (
                <div key={offer.id} className="ticket-card px-5 pt-5 pb-6 border-crate-blue/30 bg-crate-blue/5">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-widest text-crate-blue font-bold px-1.5 py-0.5 rounded-sm bg-crate-blue/10 mb-2 inline-block">New Offer</span>
                      <p className="font-serif text-lg text-ledger-ink">
                        From {offer.lender_accounts?.organizations?.name || "Lender"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50 mb-0.5">Offer Amount</p>
                      <p className="font-mono text-xl font-bold text-crate-blue">{(offer.offer_amount / 100).toLocaleString()} KES</p>
                    </div>
                  </div>
                  
                  <div className="flex gap-8 mb-6 border-y border-ledger-ink/10 py-3 mt-4">
                    <div>
                      <p className="font-mono text-[10px] text-ledger-ink/50 uppercase">Interest</p>
                      <p className="font-mono text-ledger-ink font-medium">{offer.interest_rate_bps / 100}%</p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] text-ledger-ink/50 uppercase">Term</p>
                      <p className="font-mono text-ledger-ink font-medium">{offer.term_days} Days</p>
                    </div>
                  </div>
                  
                  <div className="flex gap-3">
                    <button 
                      onClick={() => handleOfferResponse(offer.id, true)}
                      className="flex-1 bg-crate-blue hover:bg-crate-blue-dark text-white rounded font-sans text-sm font-medium py-2 transition-colors"
                    >
                      Accept Offer
                    </button>
                    <button 
                      onClick={() => handleOfferResponse(offer.id, false)}
                      className="flex-1 bg-white border border-ledger-ink/20 hover:border-scrap-rust text-ledger-ink hover:text-scrap-rust rounded font-sans text-sm font-medium py-2 transition-colors"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Recent Events List */}
        <section className="space-y-4">
          <h3 className="font-serif text-lg text-ledger-ink">Recent Activity</h3>
          
          {loading ? (
            <div className="space-y-4">
              <TicketSkeleton />
              <TicketSkeleton />
            </div>
          ) : events.length === 0 ? (
            <div className="ticket-card p-10 flex flex-col items-center justify-center text-center border-dashed border-ledger-ink/20 bg-white/30">
              <div className="w-12 h-12 bg-ledger-ink/5 rounded-full flex items-center justify-center mb-4">
                <Plus className="w-6 h-6 text-ledger-ink/40" />
              </div>
              <p className="font-serif text-lg text-ledger-ink mb-1">No collections logged yet</p>
              <p className="text-xs text-ledger-ink/60 mb-6 max-w-[250px]">Your trust score is built entirely from verified transactions. Log your first collection to start.</p>
              <Link 
                href="/dashboard/log"
                className="px-5 py-2 bg-white border border-ledger-ink/15 hover:border-crate-blue text-sm font-medium rounded-lg text-ledger-ink transition-colors shadow-sm"
              >
                Log first collection
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {events.map(evt => {
                const items = evt.collection_event_items || []
                const totalWeight = items.reduce((acc: number, item: any) => acc + (Number(item.quantity) || 0), 0)
                
                return (
                  <div key={evt.id} className="ticket-card px-5 pt-5 pb-6">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <p className="font-mono text-[10px] text-ledger-ink/50 uppercase tracking-widest mb-1 flex items-center gap-2">
                          <Clock className="w-3 h-3" />
                          {new Date(evt.created_at).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </p>
                        <p className="font-serif text-lg text-ledger-ink">
                          To {evt.organizations?.name}
                        </p>
                      </div>
                      {getStatusBadge(evt.status)}
                    </div>
                    
                    {items.length > 0 && (
                      <div className="bg-kraft-dark/30 border border-ledger-ink/5 rounded-md p-3 mb-4">
                        {items.map((item: any, idx: number) => (
                          <div key={idx} className="flex justify-between items-center text-xs py-1.5 border-b border-ledger-ink/5 last:border-0">
                            <span className="text-ledger-ink/70 flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-ledger-ink/30"></span>
                              {item.material_types?.code}
                            </span>
                            <span className="font-mono text-ledger-ink">
                              <span className="text-ledger-ink/50 mr-2">{item.quantity} kg</span> 
                              KES {(item.unit_price / 100).toLocaleString()}/kg
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex items-end justify-between border-t border-dashed border-ledger-ink/10 pt-4">
                      <div>
                        {evt.photo_url ? (
                          <a href={evt.photo_url} target="_blank" rel="noreferrer" className="text-[11px] text-crate-blue hover:underline font-mono">
                            View attachment ↗
                          </a>
                        ) : (
                          <span className="text-[10px] text-ledger-ink/30 font-mono">No attachment</span>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50 mb-0.5">Total Value</p>
                        <p className="font-mono text-xl font-bold text-ledger-ink">{(evt.total_amount / 100).toLocaleString()} KES</p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

      </main>
    </div>
  )
}
