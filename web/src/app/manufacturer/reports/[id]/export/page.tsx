"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { Loader2, Download, Printer, ArrowLeft, ArrowDownToLine } from "lucide-react"

export default function ComplianceExportPage() {
  const router = useRouter()
  const params = useParams()
  const obId = params.id as string
  const supabase = createClient()

  const [loading, setLoading] = useState(true)
  const [org, setOrg] = useState<any>(null)
  const [ob, setOb] = useState<any>(null)
  const [verifiedEvents, setVerifiedEvents] = useState<any[]>([])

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

    // 1. Get Obligation
    const { data: obData, error: obErr } = await supabase
      .from('epr_obligations')
      .select('*, material_types(display_name, code), organizations!epr_obligations_manufacturer_org_id_fkey(name, county, id)')
      .eq('id', obId)
      .single()

    if (obErr || !obData) {
      alert("Report not found")
      router.push("/manufacturer/reports")
      return
    }
    
    setOb(obData)
    setOrg(obData.organizations)

    // 2. Get Verified Events for this Obligation
    const { data: events } = await supabase
      .from('collection_events')
      .select('*, seller_org:organizations!collection_events_seller_org_id_fkey(name, id), buyer_org:organizations!collection_events_buyer_org_id_fkey(name, id), collection_event_items(quantity, material_types(code))')
      .eq('epr_obligation_id', obId)
      .eq('status', 'verified')
      .order('updated_at', { ascending: false }) // updated_at is roughly when it was verified

    setVerifiedEvents(events || [])
    setLoading(false)
  }

  const handleDownloadCSV = () => {
    const headers = ["Verification Date", "Aggregator (Source)", "Recycler (Destination)", "Manifest ID", "Verified Quantity (kg)"]
    const rows = verifiedEvents.map(evt => {
      const qty = evt.collection_event_items?.reduce((sum: number, item: any) => sum + Number(item.quantity), 0) || 0
      return [
        new Date(evt.updated_at).toLocaleDateString(),
        `"${evt.seller_org?.name}"`,
        `"${evt.buyer_org?.name}"`,
        evt.id,
        qty
      ].join(",")
    })

    const csvContent = [headers.join(","), ...rows].join("\n")
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.setAttribute("href", url)
    link.setAttribute("download", `EPR_Compliance_Manifest_${ob?.material_types?.code}_${new Date().getFullYear()}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <Loader2 className="h-8 w-8 animate-spin text-ledger-ink/50" />
      </div>
    )
  }

  const totalVerifiedQty = verifiedEvents.reduce((acc, evt) => {
    const evtQty = evt.collection_event_items?.reduce((sum: number, item: any) => sum + Number(item.quantity), 0) || 0
    return acc + evtQty
  }, 0)

  return (
    <div className="min-h-screen bg-white">
      {/* App Chrome - Hidden when printing */}
      <div className="print:hidden bg-kraft border-b border-ledger-ink/10 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link href="/manufacturer/reports" className="flex items-center gap-2 text-sm text-ledger-ink/60 hover:text-ledger-ink transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </Link>
          <div className="flex items-center gap-3">
            <button 
              onClick={handleDownloadCSV}
              className="h-9 px-4 bg-white border border-ledger-ink/20 hover:border-ledger-ink rounded text-sm text-ledger-ink font-medium transition-colors flex items-center gap-2"
            >
              <Download className="w-4 h-4" /> CSV
            </button>
            <button 
              onClick={() => window.print()}
              className="h-9 px-4 bg-crate-blue hover:bg-crate-blue-dark rounded text-sm text-white font-medium transition-colors flex items-center gap-2 shadow-sm"
            >
              <Printer className="w-4 h-4" /> Print PDF
            </button>
          </div>
        </div>
      </div>

      {/* Document Surface */}
      <div className="max-w-[850px] mx-auto bg-white p-10 md:p-16 print:p-0 print:pt-4">
        
        {/* Document Header */}
        <div className="border-b-2 border-ledger-ink pb-8 mb-8">
          <div className="flex justify-between items-start mb-12">
            <img src="/mizani-lockup.svg" alt="Mizani" className="h-8 grayscale" />
            <div className="text-right">
              <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/60 mb-1">Official Document</p>
              <h1 className="font-serif text-2xl text-ledger-ink">EPR Compliance Manifest</h1>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50 mb-2">Producer Information</p>
              <p className="font-serif text-lg text-ledger-ink mb-1">{org?.name}</p>
              <p className="font-mono text-xs text-ledger-ink/70">ID: {org?.id}</p>
              <p className="font-mono text-xs text-ledger-ink/70">County: {org?.county}</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50 mb-2">Obligation Period</p>
              <p className="font-serif text-lg text-ledger-ink mb-1">
                {new Date(ob.period_start).toLocaleDateString('en-GB')} &mdash; {new Date(ob.period_end).toLocaleDateString('en-GB')}
              </p>
              <p className="font-mono text-xs text-ledger-ink/70">Generated: {new Date().toLocaleString('en-GB')}</p>
            </div>
          </div>
        </div>

        {/* Executive Summary */}
        <div className="flex gap-4 mb-10">
          <div className="flex-1 border border-ledger-ink/10 p-5 rounded-sm">
            <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50 mb-1">Material Category</p>
            <p className="font-serif text-2xl text-ledger-ink">{ob.material_types?.display_name}</p>
            <p className="font-mono text-xs text-ledger-ink/40 uppercase">{ob.material_types?.code}</p>
          </div>
          <div className="flex-1 border border-ledger-ink/10 p-5 rounded-sm bg-ledger-ink/5">
            <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50 mb-1">Verified Volume (kg)</p>
            <p className="font-serif text-2xl text-ledger-ink">{totalVerifiedQty.toLocaleString()}</p>
            <p className="font-mono text-xs text-ledger-ink/40 uppercase">
              Target: {parseFloat(ob.obligated_quantity_kg).toLocaleString()} kg
            </p>
          </div>
        </div>

        {/* Tabular Breakdown */}
        <div>
          <h3 className="font-serif text-lg text-ledger-ink mb-4">Verified Transaction Ledger</h3>
          
          <table className="w-full text-sm border-collapse">
            <thead className="bg-ledger-ink text-white font-mono text-[10px] uppercase tracking-widest text-left">
              <tr>
                <th className="px-4 py-3 font-normal border border-ledger-ink">Verification Date</th>
                <th className="px-4 py-3 font-normal border border-ledger-ink">Aggregator (Source)</th>
                <th className="px-4 py-3 font-normal border border-ledger-ink">Recycler (Destination)</th>
                <th className="px-4 py-3 font-normal text-right border border-ledger-ink">Quantity (kg)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ledger-ink/10 text-ledger-ink border-b border-ledger-ink/10">
              {verifiedEvents.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center font-mono text-xs text-ledger-ink/40 italic border-x border-ledger-ink/10">
                    No verified transactions found for this period.
                  </td>
                </tr>
              ) : (
                verifiedEvents.map((evt, i) => {
                  const qty = evt.collection_event_items?.reduce((sum: number, item: any) => sum + Number(item.quantity), 0) || 0
                  return (
                    <tr key={evt.id} className={i % 2 === 0 ? 'bg-white' : 'bg-ledger-ink/[0.02]'}>
                      <td className="px-4 py-3 border-x border-ledger-ink/10 font-mono text-xs">
                        {new Date(evt.updated_at).toLocaleDateString('en-GB')}
                      </td>
                      <td className="px-4 py-3 border-x border-ledger-ink/10">
                        {evt.seller_org?.name}
                      </td>
                      <td className="px-4 py-3 border-x border-ledger-ink/10">
                        {evt.buyer_org?.name}
                      </td>
                      <td className="px-4 py-3 border-x border-ledger-ink/10 text-right font-mono font-medium">
                        {qty.toLocaleString()}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
            {verifiedEvents.length > 0 && (
              <tfoot className="bg-ledger-ink/5 border-b-2 border-ledger-ink">
                <tr>
                  <td colSpan={3} className="px-4 py-4 border-x border-ledger-ink/10 text-right font-serif text-base text-ledger-ink">
                    Total Certified Volume
                  </td>
                  <td className="px-4 py-4 border-x border-ledger-ink/10 text-right font-mono text-lg font-bold text-ledger-ink">
                    {totalVerifiedQty.toLocaleString()}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Footer */}
        <div className="mt-16 pt-8 border-t border-ledger-ink/20 flex justify-between items-end">
          <div>
            <p className="font-serif text-sm text-ledger-ink mb-1">Mizani Ledger Traceability</p>
            <p className="font-mono text-[10px] text-ledger-ink/50 max-w-sm leading-relaxed">
              All transactions listed above have been cryptographically signed and physically verified by the destination recycling facility. 
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[9px] uppercase tracking-widest text-ledger-ink/40">Powered by</p>
            <img src="/mizani-lockup.svg" alt="Mizani" className="h-4 opacity-50 grayscale mt-1 inline-block" />
          </div>
        </div>

      </div>
    </div>
  )
}
