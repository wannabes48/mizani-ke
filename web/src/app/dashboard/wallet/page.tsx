"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { ArrowLeft, Wallet, ArrowDownLeft, ArrowUpRight, Loader2, Receipt } from "lucide-react"

export default function WalletPage() {
  const router = useRouter()
  const supabase = createClient()
  
  const [loading, setLoading] = useState(true)
  const [org, setOrg] = useState<any>(null)
  const [transactions, setTransactions] = useState<any[]>([])
  
  // Filtering
  const [filter, setFilter] = useState<string>("all")
  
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

    const { data: profile } = await supabase.from('users').select('*').eq('id', user.id).single()
    if (!profile) return

    const { data: orgData } = await supabase.from('organizations').select('*').eq('id', profile.organization_id).single()
    setOrg(orgData)

    const { data: txns } = await supabase
      .from('ledger_transactions')
      .select('*, collection_events(buyer_org_id)')
      .eq('organization_id', profile.organization_id)
      .order('created_at', { ascending: false })
      
    setTransactions(txns || [])
    setLoading(false)
  }

  // Live computation
  const liveBalance = transactions.reduce((acc, txn) => {
    return txn.direction === 'credit' ? acc + txn.amount : acc - txn.amount
  }, 0)

  // Filtering
  const filteredTransactions = transactions.filter(txn => {
    if (filter === 'all') return true
    return txn.source === filter
  })

  const FilterTab = ({ value, label }: { value: string, label: string }) => {
    const active = filter === value
    return (
      <button 
        onClick={() => setFilter(value)}
        className={`px-4 py-2 font-mono text-xs uppercase tracking-widest rounded-full transition-colors whitespace-nowrap ${
          active 
            ? 'bg-ledger-ink text-white shadow-sm' 
            : 'bg-white/60 text-ledger-ink/50 hover:bg-white hover:text-ledger-ink border border-ledger-ink/5'
        }`}
      >
        {label}
      </button>
    )
  }

  return (
    <div className="min-h-screen bg-kraft pb-20">
      {/* Header */}
      <header className="border-b border-ledger-ink/10 bg-white/40 sticky top-0 z-20 backdrop-blur-md">
        <div className="max-w-2xl mx-auto px-5 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-ledger-ink/5 transition-colors">
              <ArrowLeft className="w-4 h-4 text-ledger-ink" />
            </Link>
            <div>
              <h1 className="font-serif text-lg text-ledger-ink">Wallet</h1>
              <p className="text-[10px] uppercase tracking-widest text-ledger-ink/50 font-mono">
                {org?.name}
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-5 pt-8 space-y-8">
        
        {/* Balance Hero */}
        <section className="bg-kraft-dark/30 border border-ledger-ink/5 rounded-2xl p-8 relative overflow-hidden">
          <div className="absolute right-0 top-0 w-64 h-64 bg-crate-blue/5 rounded-full blur-3xl translate-x-1/3 -translate-y-1/3"></div>
          
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-3">
              <Wallet className="w-4 h-4 text-ledger-ink/40" />
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-ledger-ink/60">
                Available Balance
              </p>
            </div>
            
            <div className="flex items-end gap-2">
              <span className="font-serif text-3xl text-ledger-ink/50 pb-1.5">KES</span>
              {loading ? (
                <div className="h-16 w-48 bg-ledger-ink/5 animate-pulse rounded-lg"></div>
              ) : (
                <h2 className="text-7xl font-mono font-bold text-ledger-ink leading-none tracking-tight">
                  {(liveBalance / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </h2>
              )}
            </div>
          </div>
        </section>

        {/* Filter Tabs */}
        <section className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide -mx-5 px-5 md:mx-0 md:px-0">
          <FilterTab value="all" label="All History" />
          <FilterTab value="mpesa" label="M-Pesa" />
          <FilterTab value="stripe" label="Stripe" />
          <FilterTab value="manual_adjustment" label="Manual" />
          <FilterTab value="simulated" label="Simulated" />
        </section>

        {/* Transaction List */}
        <section className="space-y-3">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-ledger-ink/30" />
            </div>
          ) : transactions.length === 0 ? (
            <div className="ticket-card p-10 flex flex-col items-center justify-center text-center border-dashed border-ledger-ink/20 bg-white/30">
              <div className="w-12 h-12 bg-ledger-ink/5 rounded-full flex items-center justify-center mb-4">
                <Wallet className="w-6 h-6 text-ledger-ink/40" />
              </div>
              <p className="font-serif text-lg text-ledger-ink mb-1">Empty Wallet</p>
              <p className="text-xs text-ledger-ink/60 max-w-[250px]">Your balance will update automatically when collection events are verified and paid.</p>
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-ledger-ink/10 rounded-xl">
              <p className="text-sm text-ledger-ink/50 italic">No transactions found for this filter.</p>
            </div>
          ) : (
            filteredTransactions.map(txn => {
              const isCredit = txn.direction === 'credit'
              
              return (
                <div key={txn.id} className="bg-white border border-ledger-ink/10 hover:border-ledger-ink/20 rounded-xl p-4 transition-colors flex items-center justify-between group">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      isCredit ? 'bg-bale-green/10' : 'bg-scrap-rust/10'
                    }`}>
                      {isCredit ? (
                        <ArrowDownLeft className={`w-5 h-5 text-bale-green`} />
                      ) : (
                        <ArrowUpRight className={`w-5 h-5 text-scrap-rust`} />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={`text-[10px] uppercase font-bold tracking-widest px-1.5 py-0.5 rounded-sm ${
                          isCredit ? 'bg-bale-green text-white' : 'bg-scrap-rust text-white'
                        }`}>
                          {txn.direction}
                        </span>
                        <span className="text-[10px] uppercase font-mono tracking-widest text-ledger-ink/40 border border-ledger-ink/10 px-1.5 py-0.5 rounded-sm bg-ledger-ink/5">
                          {txn.source.replace('_', ' ')}
                        </span>
                      </div>
                      
                      <p className="text-[11px] font-mono text-ledger-ink/50 mt-1.5 flex items-center gap-2">
                        {new Date(txn.created_at).toLocaleString('en-KE', { 
                          day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                        })}
                        {txn.external_reference && (
                          <>
                            <span className="w-1 h-1 rounded-full bg-ledger-ink/20"></span>
                            <span className="text-ledger-ink/40">Ref: {txn.external_reference.substring(0,8)}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <span className={`font-mono font-bold text-lg ${isCredit ? 'text-bale-green' : 'text-scrap-rust'}`}>
                      {isCredit ? '+' : '-'} {(txn.amount / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    {txn.collection_event_id && (
                      <Link href={`#event-${txn.collection_event_id}`} className="block mt-1 text-[10px] text-crate-blue hover:underline flex items-center justify-end gap-1 font-mono">
                        <Receipt className="w-3 h-3" /> Event receipt
                      </Link>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </section>
      </main>
    </div>
  )
}
