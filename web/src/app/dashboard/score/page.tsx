"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { ArrowLeft, Clock, Info } from "lucide-react"
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

function SparklineSkeleton() {
  return <div className="h-[120px] w-full bg-ledger-ink/5 animate-pulse rounded-lg"></div>
}

export default function ScorePage() {
  const router = useRouter()
  const supabase = createClient()
  
  const [loading, setLoading] = useState(true)
  const [org, setOrg] = useState<any>(null)
  const [scoreData, setScoreData] = useState<any>(null)
  const [factors, setFactors] = useState<any[]>([])
  const [historyData, setHistoryData] = useState<any[]>([])
  const [eventsData, setEventsData] = useState<any[]>([])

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

    const { data: scoreHistory } = await supabase
      .from('credit_scores')
      .select('*, score_factors(*)')
      .eq('organization_id', profile.organization_id)
      .order('computed_at', { ascending: true })
      
    if (scoreHistory && scoreHistory.length > 0) {
      setScoreData(scoreHistory[scoreHistory.length - 1])
      setFactors(scoreHistory[scoreHistory.length - 1].score_factors || [])
    }
    
    const { data: recentEvents } = await supabase
      .from('collection_events')
      .select('*, organizations!collection_events_buyer_org_id_fkey(name)')
      .eq('seller_org_id', profile.organization_id)
      .eq('status', 'verified')
      .order('created_at', { ascending: false })
      .limit(20)
      
    setHistoryData(scoreHistory || [])
    setEventsData(recentEvents || [])
    
    setLoading(false)
  }

  // Find individual factors
  const volumeFactor = factors.find(f => f.factor_code === 'VOLUME_CONSISTENCY')
  const txnFactor = factors.find(f => f.factor_code === 'TXN_FREQUENCY')
  const priceFactor = factors.find(f => f.factor_code === 'PRICE_VARIANCE')
  const tenureFactor = factors.find(f => f.factor_code === 'TENURE_MONTHS')

  const chartData = historyData.map(h => ({ 
    date: new Date(h.computed_at).toLocaleDateString('en-KE', { month: 'short', day: 'numeric' }), 
    score: h.score 
  }))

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
              <h1 className="font-serif text-lg text-ledger-ink">Trust Score Details</h1>
              <p className="text-[10px] uppercase tracking-widest text-ledger-ink/50 font-mono">
                {org?.name}
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-5 pt-8 space-y-8">
        
        {/* Score Hero */}
        <section className="bg-kraft-dark/30 border border-ledger-ink/5 rounded-2xl p-8 text-center relative overflow-hidden">
          <div className="absolute -left-20 -bottom-20 w-64 h-64 bg-crate-blue/5 rounded-full blur-3xl"></div>
          
          <div className="relative z-10">
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-ledger-ink/60 mb-2">
              Current Score
            </p>
            <h2 className="text-8xl font-sans font-bold text-crate-blue leading-none tracking-tight mb-4">
              {loading ? "--" : (scoreData?.score ?? "0")}
            </h2>
            <div className="inline-flex items-center gap-2 bg-white/60 border border-ledger-ink/10 rounded-full px-4 py-1.5 text-xs text-ledger-ink/70">
              <Info className="w-3.5 h-3.5" />
              <span>Out of 100 possible points</span>
            </div>
          </div>
        </section>

        {/* Factor Breakdown */}
        <section className="space-y-4">
          <h3 className="font-serif text-xl text-ledger-ink">Factor Breakdown</h3>
          <p className="text-sm text-ledger-ink/65 mb-6">
            Your score is calculated from four transparent factors based purely on your verified ledger history. No black boxes.
          </p>

          <div className="bg-white border border-ledger-ink/10 rounded-xl divide-y divide-ledger-ink/5">
            {/* Factor: Volume */}
            <div className="p-5">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h4 className="font-medium text-ledger-ink">Volume Consistency</h4>
                  <p className="text-xs text-ledger-ink/50 font-mono mt-0.5">Raw value: CV {volumeFactor?.raw_value?.toFixed(2) ?? '0.00'}</p>
                </div>
                <span className="font-mono font-bold text-crate-blue">{volumeFactor?.weighted_contribution ?? 0} <span className="text-ledger-ink/40 text-xs">/ 30</span></span>
              </div>
              <div className="w-full h-1.5 bg-ledger-ink/5 rounded-full overflow-hidden mb-3">
                <div 
                  className="h-full bg-crate-blue rounded-full transition-all duration-1000" 
                  style={{ width: `${((volumeFactor?.weighted_contribution ?? 0) / 30) * 100}%` }}
                />
              </div>
              <p className="text-xs text-ledger-ink/60">Measures the stability of your weekly collection volumes. Lower variance yields more points.</p>
            </div>

            {/* Factor: Frequency */}
            <div className="p-5">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h4 className="font-medium text-ledger-ink">Transaction Frequency</h4>
                  <p className="text-xs text-ledger-ink/50 font-mono mt-0.5">Raw value: {txnFactor?.raw_value ?? 0} events in 90 days</p>
                </div>
                <span className="font-mono font-bold text-crate-blue">{txnFactor?.weighted_contribution ?? 0} <span className="text-ledger-ink/40 text-xs">/ 25</span></span>
              </div>
              <div className="w-full h-1.5 bg-ledger-ink/5 rounded-full overflow-hidden mb-3">
                <div 
                  className="h-full bg-crate-blue rounded-full transition-all duration-1000" 
                  style={{ width: `${((txnFactor?.weighted_contribution ?? 0) / 25) * 100}%` }}
                />
              </div>
              <p className="text-xs text-ledger-ink/60">Rewards regular, frequent deposits into the ledger.</p>
            </div>

            {/* Factor: Tenure */}
            <div className="p-5">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h4 className="font-medium text-ledger-ink">Platform Tenure</h4>
                  <p className="text-xs text-ledger-ink/50 font-mono mt-0.5">Raw value: {tenureFactor?.raw_value?.toFixed(1) ?? '0'} months</p>
                </div>
                <span className="font-mono font-bold text-crate-blue">{tenureFactor?.weighted_contribution ?? 0} <span className="text-ledger-ink/40 text-xs">/ 25</span></span>
              </div>
              <div className="w-full h-1.5 bg-ledger-ink/5 rounded-full overflow-hidden mb-3">
                <div 
                  className="h-full bg-crate-blue rounded-full transition-all duration-1000" 
                  style={{ width: `${((tenureFactor?.weighted_contribution ?? 0) / 25) * 100}%` }}
                />
              </div>
              <p className="text-xs text-ledger-ink/60">Time since your first verified transaction. Long-standing aggregators earn more trust.</p>
            </div>

            {/* Factor: Price Quality */}
            <div className="p-5">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h4 className="font-medium text-ledger-ink">Price Quality</h4>
                  <p className="text-xs text-ledger-ink/50 font-mono mt-0.5">Raw value: Ratio {priceFactor?.raw_value?.toFixed(2) ?? '1.00'}</p>
                </div>
                <span className="font-mono font-bold text-crate-blue">{priceFactor?.weighted_contribution ?? 0} <span className="text-ledger-ink/40 text-xs">/ 20</span></span>
              </div>
              <div className="w-full h-1.5 bg-ledger-ink/5 rounded-full overflow-hidden mb-3">
                <div 
                  className="h-full bg-crate-blue rounded-full transition-all duration-1000" 
                  style={{ width: `${((priceFactor?.weighted_contribution ?? 0) / 20) * 100}%` }}
                />
              </div>
              <p className="text-xs text-ledger-ink/60">Ratio of your average selling price against standard market benchmarks.</p>
            </div>
          </div>
        </section>

        {/* Trend Sparkline */}
        <section className="space-y-4">
          <h3 className="font-serif text-xl text-ledger-ink">Score Trend</h3>
          <div className="bg-kraft-dark/30 border border-ledger-ink/5 rounded-xl p-5">
            {loading ? (
              <SparklineSkeleton />
            ) : historyData.length < 2 ? (
              <div className="h-[120px] flex flex-col items-center justify-center text-center">
                <p className="text-sm text-ledger-ink/60 mb-1">Not enough history</p>
                <p className="text-[10px] text-ledger-ink/40 font-mono">Your trend sparkline will appear once your score updates a second time.</p>
              </div>
            ) : (
              <div className="h-[120px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                    <XAxis 
                      dataKey="date" 
                      hide 
                    />
                    <YAxis 
                      domain={['dataMin - 5', 100]} 
                      hide 
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#1c2120', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                      itemStyle={{ color: '#fff' }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="score" 
                      stroke="#0055FF" 
                      strokeWidth={3} 
                      dot={{ fill: '#0055FF', strokeWidth: 0, r: 4 }} 
                      activeDot={{ r: 6, fill: '#0055FF', stroke: '#fff', strokeWidth: 2 }} 
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>

        {/* Underlying Events */}
        <section className="space-y-4 pt-4">
          <div>
            <h3 className="font-serif text-xl text-ledger-ink">Underlying Events</h3>
            <p className="text-xs text-ledger-ink/60 mt-1">The verified collections powering your current score.</p>
          </div>

          <div className="space-y-3">
            {eventsData.length === 0 && !loading && (
              <p className="text-sm text-ledger-ink/50 italic py-4">No verified events found.</p>
            )}
            
            {eventsData.map(evt => (
              <Link key={evt.id} href={`#ticket-${evt.id}`} className="block group">
                <div className="bg-white border border-ledger-ink/10 hover:border-crate-blue/30 rounded-xl p-4 transition-colors flex justify-between items-center">
                  <div>
                    <p className="font-medium text-sm text-ledger-ink group-hover:text-crate-blue transition-colors">
                      To {evt.organizations?.name}
                    </p>
                    <p className="text-[10px] uppercase tracking-widest text-ledger-ink/50 font-mono mt-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(evt.created_at).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-ledger-ink block">{(evt.total_amount / 100).toLocaleString()} KES</span>
                    <span className="stamp-badge border-bale-green text-bale-green scale-75 origin-right inline-block mt-1">VERIFIED</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

      </main>
    </div>
  )
}
