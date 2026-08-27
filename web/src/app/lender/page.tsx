"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"

const FACTOR_DESCRIPTIONS: Record<string, { maxPts: number }> = {
  "VOLUME_CONSISTENCY": { maxPts: 30 },
  "TXN_FREQUENCY": { maxPts: 25 },
  "PRICE_VARIANCE": { maxPts: 20 },
  "TENURE_MONTHS": { maxPts: 25 },
}

export default function LenderLookupPage() {
  const supabase = createClient()
  const [query, setQuery] = useState("")
  const [isSearching, setIsSearching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [error, setError] = useState("")
  
  const [resultOrg, setResultOrg] = useState<any>(null)
  const [resultScore, setResultScore] = useState<number>(0)
  const [resultFactors, setResultFactors] = useState<any[]>([])

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return
    
    setIsSearching(true)
    setError("")
    setHasSearched(false)
    setResultOrg(null)

    try {
      // Clean query
      const searchPhone = query.trim().startsWith('+') ? query.trim() : `+254${query.trim().replace(/^0/, '')}`

      // 1. Find Organization
      const { data: org, error: orgErr } = await supabase
        .from('organizations')
        .select('*')
        .eq('contact_phone', searchPhone)
        .eq('org_type', 'aggregator')
        .single()
        
      if (orgErr || !org) {
        throw new Error("No aggregator found with that phone number.")
      }

      // 2. Find Score
      const { data: scoreData } = await supabase
        .from('credit_scores')
        .select('score')
        .eq('organization_id', org.id)
        .single()
        
      // 3. Find Factors
      const { data: factorData } = await supabase
        .from('score_factors')
        .select('*')
        .eq('organization_id', org.id)

      // 4. Log request (Lender is unauthenticated in Phase 0, so lender_account_id is null)
      await supabase.from('score_lookup_requests').insert({
        target_org_id: org.id
      })

      setResultOrg(org)
      setResultScore(scoreData?.score ?? 0)
      setResultFactors(factorData || [])
      setHasSearched(true)
      
    } catch (err: any) {
      setError(err.message)
    } finally {
      setIsSearching(false)
    }
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Formal Header */}
      <header className="border-b border-border/50 py-6 px-8 bg-surface">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="font-serif text-3xl font-bold tracking-widest text-ledger-ink">MIZANI</h1>
            <p className="text-sm font-serif text-muted-foreground uppercase tracking-widest mt-1">Lending Partner Portal</p>
          </div>
          <div className="text-right font-mono text-xs text-muted-foreground">
            <p>PHASE 0: UNAUTHENTICATED PREVIEW</p>
            <p>SECURE LOOKUP API</p>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-8 space-y-12">
        <section>
          <h2 className="font-serif text-xl mb-4">Query Aggregator Score</h2>
          <form onSubmit={handleSearch} className="flex gap-4 items-start">
            <div className="flex-1 max-w-md">
              <Input 
                placeholder="Enter Phone Number (e.g. 0710000000)" 
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="font-mono"
              />
              {error && <p className="text-sm text-scrap-rust mt-2">{error}</p>}
            </div>
            <Button type="submit" disabled={isSearching}>
              {isSearching ? "Searching..." : "Execute Query"}
            </Button>
          </form>
        </section>

        {hasSearched && resultOrg && (
          <section className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="border-t border-b border-border/50 py-4 flex justify-between items-end">
              <div>
                <h3 className="font-serif text-2xl font-semibold">{resultOrg.name}</h3>
                <p className="font-mono text-sm text-muted-foreground mt-1">ID: {resultOrg.id}</p>
                <p className="font-mono text-sm text-muted-foreground mt-1">Phone: {resultOrg.contact_phone}</p>
              </div>
              <div className="text-right">
                <p className="font-mono text-sm text-muted-foreground mb-1">Generated: {new Date().toISOString().split('T')[0]}</p>
                <div className="inline-block border border-primary px-4 py-2">
                  <p className="font-mono text-xs uppercase tracking-widest text-primary mb-1">Mizani Score</p>
                  <p className="font-mono text-5xl font-bold text-primary">{resultScore}</p>
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-serif text-lg border-b border-border/50 pb-2 mb-4">Factor Analysis</h4>
              {resultFactors.length === 0 ? (
                <p className="text-muted-foreground italic">No scoring data available for this aggregator.</p>
              ) : (
                <div className="grid grid-cols-2 gap-x-12 gap-y-6">
                  {resultFactors.map(f => {
                    const maxPts = FACTOR_DESCRIPTIONS[f.factor_code]?.maxPts || 0
                    return (
                      <div key={f.id} className="flex justify-between border-b border-muted pb-2">
                        <span className="font-mono text-sm">{f.factor_code}</span>
                        <span className="font-mono text-sm text-primary">+{f.weighted_contribution} / {maxPts}</span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
            
            <div className="bg-muted/30 p-6 rounded-sm border border-border/50">
               <h4 className="font-serif text-lg mb-2">Notice</h4>
               <p className="text-sm font-serif text-muted-foreground">This report is generated directly from verified collection event ledgers. No values are self-reported. The scoring model rules-v1 evaluates trailing 90-day performance and absolute tenure.</p>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
