"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

export default function LenderDashboard() {
  const supabase = createClient()
  const router = useRouter()
  
  const [lenderAcctId, setLenderAcctId] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [isSearching, setIsSearching] = useState(false)
  const [error, setError] = useState("")
  
  const [resultOrg, setResultOrg] = useState<any>(null)
  const [resultScore, setResultScore] = useState<any>(null)
  const [resultFactors, setResultFactors] = useState<any[]>([])
  const [resultEvents, setResultEvents] = useState<any[]>([])

  // Offer Form
  const [offerAmount, setOfferAmount] = useState("")
  const [interestBps, setInterestBps] = useState("")
  const [termDays, setTermDays] = useState("30")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [offerSuccess, setOfferSuccess] = useState(false)

  useEffect(() => {
    loadLenderContext()
  }, [])

  const loadLenderContext = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push("/")
      return
    }

    const { data: profile } = await supabase.from('users').select('*').eq('id', user.id).single()
    if (!profile || profile.role !== 'lender') {
      router.push("/")
      return
    }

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
    setOfferSuccess(false)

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

      // Fetch verified events (pulling more for a better trend chart)
      const { data: eventsData } = await supabase
        .from('collection_events')
        .select('*, collection_event_items(material_types(code), quantity, unit_price), organizations!collection_events_buyer_org_id_fkey(name)')
        .eq('seller_org_id', org.id)
        .eq('status', 'verified')
        .order('created_at', { ascending: false })
        .limit(30)

      // Log request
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

  const handleMakeOffer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!resultOrg || !resultScore || !lenderAcctId) return
    
    setIsSubmitting(true)
    
    try {
      const { error: insertErr } = await supabase.from('financing_offers').insert({
        lender_account_id: lenderAcctId,
        organization_id: resultOrg.id,
        credit_score_id: resultScore.id,
        offer_amount: parseInt(offerAmount) * 100, // convert to cents
        interest_rate_bps: parseInt(interestBps),
        term_days: parseInt(termDays)
      })

      if (insertErr) throw insertErr
      
      setOfferSuccess(true)
    } catch (err: any) {
      setError("Failed to create offer: " + err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-border/50 py-6 px-8 bg-surface">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="font-serif text-3xl font-bold tracking-widest text-ledger-ink">MIZANI</h1>
            <p className="text-sm font-serif text-muted-foreground uppercase tracking-widest mt-1">Lender Operations Dashboard</p>
          </div>
          <Button variant="outline" onClick={() => { supabase.auth.signOut(); router.push('/') }}>Log Out</Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-8 space-y-12">
        <section>
          <h2 className="font-serif text-xl mb-4">Query Aggregator</h2>
          <form onSubmit={handleSearch} className="flex gap-4 items-start">
            <div className="flex-1 max-w-md">
              <Input 
                placeholder="Search by Name or Phone..." 
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="font-mono"
              />
              {error && <p className="text-sm text-scrap-rust mt-2">{error}</p>}
            </div>
            <Button type="submit" disabled={isSearching || !lenderAcctId}>
              {isSearching ? "Searching..." : "Pull Score"}
            </Button>
          </form>
        </section>

        {resultOrg && (
          <section className="space-y-8">
            <div className="border-t border-b border-border/50 py-4 flex justify-between items-end">
              <div>
                <h3 className="font-serif text-2xl font-semibold">{resultOrg.name}</h3>
                <p className="font-mono text-sm text-muted-foreground mt-1">ID: {resultOrg.id}</p>
                <p className="font-mono text-sm text-muted-foreground mt-1">Phone: {resultOrg.contact_phone}</p>
              </div>
              <div className="text-right">
                <div className="inline-block border border-primary px-4 py-2 bg-primary/5">
                  <p className="font-mono text-xs uppercase tracking-widest text-primary mb-1">Mizani Score</p>
                  <p className="font-mono text-5xl font-bold text-primary">{resultScore?.score || "N/A"}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 border-b border-border/50 pb-8">
              <div>
                <h4 className="font-serif text-lg border-b border-border/50 pb-2 mb-4">Factor Analysis</h4>
                {resultFactors.length > 0 ? (
                  <div className="space-y-2">
                    {resultFactors.map(f => (
                      <div key={f.id} className="flex justify-between items-center border-b border-muted pb-2">
                        <div>
                          <p className="font-mono text-sm">{f.factor_code}</p>
                          <p className="font-mono text-xs text-muted-foreground">Raw: {f.raw_value}</p>
                        </div>
                        <span className="font-mono text-sm font-bold text-primary">+{f.weighted_contribution} pts</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No factors available.</p>
                )}
              </div>

              <div>
                <Card ticket className="border-primary">
                  <CardHeader>
                    <CardTitle>Issue Financing Offer</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {!resultScore ? (
                      <p className="text-sm text-muted-foreground">Cannot issue offer without a valid score.</p>
                    ) : offerSuccess ? (
                      <div className="text-center py-8">
                        <p className="text-bale-green font-bold mb-2">Offer Issued Successfully!</p>
                        <p className="text-sm text-muted-foreground">The aggregator can now review this offer in their dashboard.</p>
                        <Button className="mt-4 w-full" onClick={() => setOfferSuccess(false)}>Make Another Offer</Button>
                      </div>
                    ) : (
                      <form onSubmit={handleMakeOffer} className="space-y-4">
                        <div className="space-y-2">
                          <Label>Offer Amount (KES)</Label>
                          <Input type="number" required value={offerAmount} onChange={e => setOfferAmount(e.target.value)} className="font-mono" />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Interest (Basis Pts)</Label>
                            <Input type="number" required placeholder="e.g. 1500 for 15%" value={interestBps} onChange={e => setInterestBps(e.target.value)} className="font-mono" />
                          </div>
                          <div className="space-y-2">
                            <Label>Term (Days)</Label>
                            <Input type="number" required value={termDays} onChange={e => setTermDays(e.target.value)} className="font-mono" />
                          </div>
                        </div>
                        <Button type="submit" className="w-full" disabled={isSubmitting}>
                          {isSubmitting ? "Submitting..." : "Submit Formal Offer"}
                        </Button>
                      </form>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Event-Volume Trend Chart */}
            {resultEvents.length > 0 && (
              <div className="mb-8">
                <h4 className="font-serif text-lg mb-4">Event Volume Trend</h4>
                <div className="h-[200px] w-full border border-border/50 bg-surface rounded p-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={
                      // Group events by date and sum amounts
                      Object.values(resultEvents.reduce((acc, evt) => {
                        const date = new Date(evt.created_at).toLocaleDateString()
                        if (!acc[date]) acc[date] = { date, volumeKES: 0 }
                        acc[date].volumeKES += Math.floor(evt.total_amount / 100)
                        return acc
                      }, {})).reverse() // reverse to chronological
                    }>
                      <XAxis dataKey="date" tick={{fontSize: 10}} stroke="#888888" />
                      <YAxis tick={{fontSize: 10}} stroke="#888888" />
                      <Tooltip formatter={(value) => [`${value.toLocaleString()} KES`, "Volume"]} contentStyle={{fontSize: '12px'}} />
                      <Bar dataKey="volumeKES" fill="#0055FF" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            <div>
              <h4 className="font-serif text-lg mb-4">Verified Collection History</h4>
              {resultEvents.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">No verified collection events found.</p>
              ) : (
                <div className="space-y-3">
                  {resultEvents.map(evt => {
                    const items = evt.collection_event_items || []
                    const totalWeight = items.reduce((acc: number, item: any) => acc + (Number(item.quantity) || 0), 0)
                    
                    return (
                      <div key={evt.id} className="border border-border/50 rounded p-4 flex flex-col gap-2 bg-surface">
                        <div className="flex items-center justify-between">
                          <p className="font-mono text-sm text-muted-foreground">
                            {new Date(evt.created_at).toISOString().split('T')[0]}
                          </p>
                          <p className="font-mono font-bold">{(evt.total_amount / 100).toLocaleString()} KES</p>
                        </div>
                        <p className="text-sm">Sold to: <span className="font-medium">{evt.organizations?.name}</span></p>
                        
                        {items.length > 0 && (
                          <div className="mt-2 text-xs border-t border-border/30 pt-2 grid grid-cols-1 gap-1 text-muted-foreground">
                            {items.map((item: any, idx: number) => (
                              <div key={idx} className="flex justify-between">
                                <span>{item.material_types?.code} ({item.quantity} kg)</span>
                                <span>@ {(item.unit_price / 100).toLocaleString()} KES/kg</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
