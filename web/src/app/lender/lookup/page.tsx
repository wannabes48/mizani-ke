"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { Search, Loader2, ArrowLeft, ArrowRight, FileText, CheckCircle2 } from "lucide-react"
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

export default function LenderLookupPage() {
  const supabase = createClient()
  const router = useRouter()
  
  const [lenderAcctId, setLenderAcctId] = useState<string | null>(null)
  const [lenderOrgName, setLenderOrgName] = useState<string>("")
  
  // Search State
  const [query, setQuery] = useState("")
  const [isSearching, setIsSearching] = useState(false)
  const [error, setError] = useState("")
  
  // Result State
  const [resultOrg, setResultOrg] = useState<any>(null)
  const [resultScore, setResultScore] = useState<any>(null)
  const [resultFactors, setResultFactors] = useState<any[]>([])
  const [resultEvents, setResultEvents] = useState<any[]>([])
  
  // Report Generation State
  const reportRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    loadLenderContext()
  }, [])

  const loadLenderContext = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push("/login")
      return
    }

    const { data: profile } = await supabase.from('users').select('*').eq('id', user.id).single()
    if (!profile || profile.role !== 'lender') {
      router.push("/login")
      return
    }

    // Get lender organization
    const { data: orgData } = await supabase.from('organizations').select('*').eq('id', profile.organization_id).single()
    if (orgData) setLenderOrgName(orgData.name)

    // Get lender account
    const { data: acct } = await supabase.from('lender_accounts').select('id').eq('organization_id', profile.organization_id).single()
    if (acct) {
      setLenderAcctId(acct.id)
    } else {
      setError("No active lender account found for this organization.")
    }
  }

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim() || !lenderAcctId) return
    
    setIsSearching(true)
    setError("")
    setResultOrg(null)

    try {
      const normalizedQuery = query.trim().replace(/\s+/g, '')
      const isPhoneSearch = normalizedQuery.match(/^[\+\d]+$/)
      
      let orgQuery = supabase.from('organizations').select('*').eq('org_type', 'aggregator')
      
      if (isPhoneSearch) {
        let searchPhone = normalizedQuery
        if (searchPhone.startsWith('0')) {
          searchPhone = `+254${searchPhone.substring(1)}`
        } else if (searchPhone.startsWith('254')) {
          searchPhone = `+${searchPhone}`
        } else if (searchPhone.startsWith('7') || searchPhone.startsWith('1')) {
          searchPhone = `+254${searchPhone}`
        } else if (!searchPhone.startsWith('+')) {
          searchPhone = `+${searchPhone}`
        }
        orgQuery = orgQuery.eq('contact_phone', searchPhone)
      } else {
        orgQuery = orgQuery.ilike('name', `%${query.trim()}%`)
      }

      const { data: orgData, error: orgErr } = await orgQuery
      
      if (orgErr || !orgData || orgData.length === 0) {
        throw new Error("No aggregator found matching that search. Check the phone number or name.")
      }

      const org = orgData[0] // take the first match

      const { data: scoreData } = await supabase.from('credit_scores').select('*').eq('organization_id', org.id).eq('is_current', true).single()
      
      let factorData: any[] = []
      if (scoreData) {
        const { data: factors } = await supabase.from('score_factors').select('*').eq('credit_score_id', scoreData.id)
        factorData = factors || []
      }

      // Fetch verified events
      const { data: eventsData } = await supabase
        .from('collection_events')
        .select('*, collection_event_items(material_types(code), quantity, unit_price), organizations!collection_events_buyer_org_id_fkey(name)')
        .eq('seller_org_id', org.id)
        .eq('status', 'verified')
        .order('created_at', { ascending: false })
        .limit(30)

      // Silently Log Request
      await supabase.from('score_lookup_requests').insert({
        lender_account_id: lenderAcctId,
        organization_id: org.id,
        credit_score_id: scoreData?.id || null
      })

      setResultOrg(org)
      setResultScore(scoreData)
      setResultFactors(factorData)
      setResultEvents(eventsData || [])
      
    } catch (err: any) {
      setError(err.message)
    } finally {
      setIsSearching(false)
    }
  }

  // Factor helpers
  const volumeFactor = resultFactors.find(f => f.factor_code === 'VOLUME_CONSISTENCY')
  const txnFactor = resultFactors.find(f => f.factor_code === 'TXN_FREQUENCY')
  const priceFactor = resultFactors.find(f => f.factor_code === 'PRICE_VARIANCE')
  const tenureFactor = resultFactors.find(f => f.factor_code === 'TENURE_MONTHS')

  return (
    <div className="min-h-screen bg-white">
      {/* Lender Nav */}
      <header className="border-b border-ledger-ink/10 bg-white">
        <div className="max-w-4xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="flex items-center">
              <img src="/mizani-lockup.svg" alt="Mizani Logo" className="h-6" />
              <span className="text-ledger-ink/40 font-sans ml-4 pl-4 border-l border-ledger-ink/20">Lender Portal</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-[10px] uppercase tracking-widest text-ledger-ink/50 font-mono">
              {lenderOrgName}
            </span>
            <button 
              onClick={() => supabase.auth.signOut().then(() => router.push('/login'))}
              className="text-xs text-ledger-ink/60 hover:text-scrap-rust font-mono"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 pt-12 pb-20">
        
        {/* Search Above the Fold */}
        <section className={`transition-all duration-500 ease-in-out ${resultOrg ? 'mb-12' : 'mt-20'}`}>
          <div className={`${resultOrg ? 'text-left max-w-xl' : 'text-center max-w-2xl mx-auto'}`}>
            <h1 className="font-serif text-3xl text-ledger-ink mb-3">Lookup Aggregator</h1>
            <p className="text-sm text-ledger-ink/60 mb-8">Search by registered phone number or organization name to generate a verified credit report.</p>
            
            <form onSubmit={handleSearch} className={`relative flex items-center shadow-sm ${resultOrg ? '' : 'mx-auto'}`}>
              <div className="absolute left-4 text-ledger-ink/40">
                <Search className="w-5 h-5" />
              </div>
              <input 
                type="text" 
                placeholder="e.g. +254712345678 or 'Green Recyclers'" 
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full h-14 pl-12 pr-32 rounded-lg border border-ledger-ink/20 focus:border-crate-blue outline-none font-sans text-ledger-ink text-lg placeholder:text-ledger-ink/30 transition-colors"
                autoComplete="off"
              />
              <button 
                type="submit" 
                disabled={isSearching || !query.trim() || !lenderAcctId}
                className="absolute right-2 h-10 px-6 bg-ledger-ink hover:bg-black text-white rounded font-sans text-sm font-medium transition-colors disabled:opacity-70 flex items-center justify-center min-w-[100px]"
              >
                {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : "Search"}
              </button>
            </form>

            {error && (
              <div className="mt-4 p-3 bg-scrap-rust/5 border border-scrap-rust/20 text-scrap-rust rounded text-sm text-center">
                {error}
              </div>
            )}
          </div>
        </section>

        {/* The Formal Credit Report Register */}
        {resultOrg && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div ref={reportRef} className="bg-white border border-ledger-ink/15 shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-10 md:p-14 rounded-sm relative overflow-hidden">
              
              {/* Report Header */}
              <div className="border-b-2 border-ledger-ink pb-8 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="h-6 px-2 bg-ledger-ink/5 border border-ledger-ink/10 flex items-center">
                      <span className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/70">Formal Register</span>
                    </div>
                    <span className="font-mono text-[10px] text-ledger-ink/40">
                      Generated {new Date().toLocaleString('en-KE')}
                    </span>
                  </div>
                  <h2 className="font-serif text-4xl text-ledger-ink tracking-tight mb-2">{resultOrg.name}</h2>
                  <div className="flex gap-6 font-mono text-xs text-ledger-ink/60">
                    <p>Phone: <span className="text-ledger-ink">{resultOrg.contact_phone}</span></p>
                    <p>County: <span className="text-ledger-ink">{resultOrg.county}</span></p>
                    <p>ID: <span className="text-ledger-ink">{resultOrg.id.substring(0,8)}</span></p>
                  </div>
                </div>

                <div className="text-right">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50 mb-2">Mizani Trust Score</p>
                  <div className="text-6xl font-serif text-ledger-ink">
                    {resultScore?.score || "--"}
                  </div>
                  <p className="font-mono text-[10px] text-ledger-ink/40 mt-1">/ 100 possible points</p>
                </div>
              </div>

              {/* Main Report Body */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                
                {/* Left Column: Factors */}
                <div>
                  <h3 className="font-serif text-lg text-ledger-ink border-b border-ledger-ink/10 pb-2 mb-6">Factor Analysis</h3>
                  
                  {resultFactors.length > 0 ? (
                    <table className="w-full text-sm">
                      <thead className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/40 text-left">
                        <tr>
                          <th className="pb-3 font-normal">Factor</th>
                          <th className="pb-3 font-normal text-right">Raw Measurement</th>
                          <th className="pb-3 font-normal text-right">Points Earned</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-ledger-ink/5">
                        
                        {/* Volume */}
                        <tr>
                          <td className="py-4 pr-4">
                            <span className="block text-ledger-ink">Volume Consistency</span>
                            <span className="block text-[10px] text-ledger-ink/50 mt-1 max-w-[200px]">Stability of weekly collections</span>
                          </td>
                          <td className="py-4 px-2 text-right font-mono text-ledger-ink/70 text-xs">
                            CV {volumeFactor?.raw_value?.toFixed(2) ?? '0.00'}
                          </td>
                          <td className="py-4 pl-4 text-right">
                            <span className="font-mono text-ledger-ink font-medium">{volumeFactor?.weighted_contribution ?? 0}</span>
                            <span className="font-mono text-[10px] text-ledger-ink/40 ml-1">/ 30</span>
                          </td>
                        </tr>

                        {/* Frequency */}
                        <tr>
                          <td className="py-4 pr-4">
                            <span className="block text-ledger-ink">Transaction Frequency</span>
                            <span className="block text-[10px] text-ledger-ink/50 mt-1 max-w-[200px]">Verified events in 90 days</span>
                          </td>
                          <td className="py-4 px-2 text-right font-mono text-ledger-ink/70 text-xs">
                            {txnFactor?.raw_value ?? 0} events
                          </td>
                          <td className="py-4 pl-4 text-right">
                            <span className="font-mono text-ledger-ink font-medium">{txnFactor?.weighted_contribution ?? 0}</span>
                            <span className="font-mono text-[10px] text-ledger-ink/40 ml-1">/ 25</span>
                          </td>
                        </tr>

                        {/* Tenure */}
                        <tr>
                          <td className="py-4 pr-4">
                            <span className="block text-ledger-ink">Platform Tenure</span>
                            <span className="block text-[10px] text-ledger-ink/50 mt-1 max-w-[200px]">Months active on ledger</span>
                          </td>
                          <td className="py-4 px-2 text-right font-mono text-ledger-ink/70 text-xs">
                            {tenureFactor?.raw_value?.toFixed(1) ?? '0'} mo
                          </td>
                          <td className="py-4 pl-4 text-right">
                            <span className="font-mono text-ledger-ink font-medium">{tenureFactor?.weighted_contribution ?? 0}</span>
                            <span className="font-mono text-[10px] text-ledger-ink/40 ml-1">/ 25</span>
                          </td>
                        </tr>

                        {/* Price */}
                        <tr>
                          <td className="py-4 pr-4">
                            <span className="block text-ledger-ink">Price Quality</span>
                            <span className="block text-[10px] text-ledger-ink/50 mt-1 max-w-[200px]">Ratio to market benchmark</span>
                          </td>
                          <td className="py-4 px-2 text-right font-mono text-ledger-ink/70 text-xs">
                            {priceFactor?.raw_value?.toFixed(2) ?? '1.00'}x
                          </td>
                          <td className="py-4 pl-4 text-right">
                            <span className="font-mono text-ledger-ink font-medium">{priceFactor?.weighted_contribution ?? 0}</span>
                            <span className="font-mono text-[10px] text-ledger-ink/40 ml-1">/ 20</span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  ) : (
                    <p className="text-sm text-ledger-ink/50 italic">Factor data not available for this score.</p>
                  )}
                </div>

                {/* Right Column: Charts & Totals */}
                <div>
                  <h3 className="font-serif text-lg text-ledger-ink border-b border-ledger-ink/10 pb-2 mb-6">Historical Volume Trend</h3>
                  
                  {resultEvents.length > 0 ? (
                    <>
                      <div className="h-[180px] w-full mb-6">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={
                            Object.values(resultEvents.reduce((acc, evt) => {
                              const date = new Date(evt.created_at).toLocaleDateString('en-KE', { month: 'short', day: 'numeric' })
                              if (!acc[date]) acc[date] = { date, volumeKES: 0 }
                              acc[date].volumeKES += Math.floor(evt.total_amount / 100)
                              return acc
                            }, {})).reverse()
                          }>
                            <XAxis 
                              dataKey="date" 
                              tick={{fontSize: 10, fill: '#1c2120', opacity: 0.5}} 
                              axisLine={false}
                              tickLine={false}
                              dy={10}
                            />
                            <YAxis hide />
                            <Tooltip 
                              cursor={{fill: '#f0f0f0'}}
                              formatter={(value: any) => [`${value.toLocaleString()} KES`, "Verified Volume"]} 
                              contentStyle={{backgroundColor: '#fff', border: '1px solid rgba(0,0,0,0.1)', borderRadius: '4px', fontSize: '12px'}} 
                            />
                            <Bar dataKey="volumeKES" fill="#1c2120" opacity={0.8} radius={[2, 2, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="bg-ledger-ink/5 p-4 flex justify-between items-center border-l-2 border-ledger-ink">
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/60 mb-1">Trailing 90-Day Volume</p>
                          <p className="font-serif text-xl text-ledger-ink">
                            KES {(resultEvents.reduce((acc, evt) => acc + evt.total_amount, 0) / 100).toLocaleString()}
                          </p>
                        </div>
                        <CheckCircle2 className="w-5 h-5 text-ledger-ink/30" />
                      </div>
                    </>
                  ) : (
                    <div className="h-[180px] flex items-center justify-center border border-dashed border-ledger-ink/20">
                      <p className="text-sm text-ledger-ink/40">Insufficient verified history</p>
                    </div>
                  )}
                </div>

              </div>
              
              {/* Watermark */}
              <div className="absolute right-[-40px] bottom-[-20px] opacity-[0.03] pointer-events-none select-none">
                <span className="font-serif text-[180px] font-bold leading-none">MIZANI</span>
              </div>
            </div>

            {/* Action Bar */}
            <div className="mt-6 flex justify-end">
              {resultScore ? (
                <Link 
                  href={`/lender/offers/new?org_id=${resultOrg.id}&score_id=${resultScore.id}`} 
                  className="group flex items-center gap-2 h-12 px-6 bg-white border border-ledger-ink/20 hover:border-ledger-ink hover:shadow-sm text-ledger-ink rounded transition-all font-sans text-sm font-medium"
                >
                  Proceed to Underwriting
                  <ArrowRight className="w-4 h-4 text-ledger-ink/50 group-hover:text-ledger-ink transition-colors" />
                </Link>
              ) : (
                <button 
                  disabled
                  className="group flex items-center gap-2 h-12 px-6 bg-ledger-ink/5 text-ledger-ink/40 rounded font-sans text-sm font-medium cursor-not-allowed"
                >
                  Score Required for Underwriting
                </button>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
