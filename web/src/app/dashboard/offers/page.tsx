"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"

export default function OffersPage() {
  const router = useRouter()
  const supabase = createClient()
  
  const [loading, setLoading] = useState(true)
  const [offers, setOffers] = useState<any[]>([])

  useEffect(() => {
    loadOffers()
  }, [])

  const loadOffers = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push("/")
      return
    }

    const { data: profile } = await supabase.from('users').select('organization_id').eq('id', user.id).single()
    if (!profile) return

    // Fetch offers
    const { data: offerData } = await supabase
      .from('financing_offers')
      .select(`
        *,
        lender_accounts ( organizations ( name ) )
      `)
      .eq('organization_id', profile.organization_id)
      .order('created_at', { ascending: false })

    if (offerData) {
      setOffers(offerData)
    }

    setLoading(false)
  }

  const handleRespond = async (offerId: string, status: 'accepted' | 'declined') => {
    const { error } = await supabase
      .from('financing_offers')
      .update({ 
        status: status,
        responded_at: new Date().toISOString()
      })
      .eq('id', offerId)

    if (!error) {
      loadOffers()
    }
  }

  if (loading) return <div className="p-8 text-center font-mono">LOADING OFFERS...</div>

  return (
    <div className="container mx-auto p-4 max-w-4xl space-y-8">
      <header className="flex items-center justify-between border-b border-border pb-4">
        <div>
          <h1 className="font-serif text-2xl font-bold tracking-widest text-ledger-ink">MIZANI</h1>
          <p className="text-sm text-muted-foreground">Financing Offers</p>
        </div>
        <Link href="/dashboard">
          <Button variant="outline" size="sm">Dashboard ←</Button>
        </Link>
      </header>
      
      <div className="bg-muted/30 p-4 rounded-sm border border-border/50">
         <p className="text-sm font-serif text-muted-foreground">
           <strong>Notice:</strong> In this Phase 1 preview, accepting an offer records your intent and timestamps the agreement, but no loan servicing logic or real fund disbursement is executed.
         </p>
      </div>

      <div className="space-y-4">
        {offers.length === 0 && (
          <p className="text-muted-foreground italic">No financing offers available.</p>
        )}
        
        {offers.map(offer => {
          const lenderName = offer.lender_accounts?.organizations?.name || "Unknown Lender"
          return (
            <Card key={offer.id} ticket className={offer.status === 'pending' ? 'border-primary' : 'opacity-70'}>
              <CardHeader className="pb-2">
                <div className="flex justify-between items-start">
                  <CardTitle>{lenderName}</CardTitle>
                  <span className={`font-mono text-sm px-2 py-1 rounded-sm uppercase ${
                    offer.status === 'pending' ? 'bg-primary/10 text-primary' : 
                    offer.status === 'accepted' ? 'bg-bale-green/20 text-bale-green' : 'bg-scrap-rust/20 text-scrap-rust'
                  }`}>
                    {offer.status}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-4 mb-6">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase font-mono mb-1">Principal</p>
                    <p className="font-mono text-xl font-bold">KES {(offer.offer_amount / 100).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase font-mono mb-1">Interest</p>
                    <p className="font-mono text-xl font-bold">{(offer.interest_rate_bps / 100).toFixed(2)}%</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase font-mono mb-1">Term</p>
                    <p className="font-mono text-xl font-bold">{offer.term_days} Days</p>
                  </div>
                </div>

                {offer.status === 'pending' && (
                  <div className="flex gap-4 border-t border-border/50 pt-4">
                    <Button className="w-full bg-bale-green hover:bg-bale-green/90 text-white" onClick={() => handleRespond(offer.id, 'accepted')}>
                      Accept Offer
                    </Button>
                    <Button variant="outline" className="w-full text-scrap-rust hover:bg-scrap-rust/10" onClick={() => handleRespond(offer.id, 'declined')}>
                      Decline
                    </Button>
                  </div>
                )}
                
                {offer.responded_at && (
                  <p className="text-xs font-mono text-muted-foreground border-t border-border/50 pt-4">
                    Responded: {new Date(offer.responded_at).toLocaleString()}
                  </p>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
