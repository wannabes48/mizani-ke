"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { ArrowLeft, Plus, Trash2, UploadCloud, Loader2 } from "lucide-react"

export default function LogEventPage() {
  const router = useRouter()
  const supabase = createClient()
  
  const [loading, setLoading] = useState(true)
  const [org, setOrg] = useState<any>(null)
  
  // Reference Data
  const [materialTypes, setMaterialTypes] = useState<any[]>([])
  const [buyers, setBuyers] = useState<any[]>([])
  // Form State
  const [selectedBuyer, setSelectedBuyer] = useState("")
  const [buyerSearch, setBuyerSearch] = useState("")
  const [showBuyerDropdown, setShowBuyerDropdown] = useState(false)
  
  const [lineItems, setLineItems] = useState([{ id: Date.now(), material_id: "", quantity: "", unit_price: "" }])
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  // Validation State
  const [errors, setErrors] = useState<{buyer?: string, items?: string[], general?: string}>({ items: [] })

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

    const { data: profile } = await supabase.from('users').select('organization_id').eq('id', user.id).single()
    if (!profile) {
      router.push("/login")
      return
    }

    const { data: orgData } = await supabase.from('organizations').select('id, name').eq('id', profile.organization_id).single()
    setOrg(orgData)

    const { data: mtData } = await supabase.from('material_types').select('*').order('display_name')
    setMaterialTypes(mtData || [])
    if (mtData && mtData.length > 0) {
      setLineItems([{ id: Date.now(), material_id: mtData[0].id, quantity: "", unit_price: "" }])
    }

    const { data: recData } = await supabase.from('organizations').select('id, name').eq('org_type', 'recycler').order('name')
    // Deduplicate buyers by name in case of double test entries
    const uniqueBuyers = Array.from(new Map((recData || []).map(item => [item.name, item])).values());
    setBuyers(uniqueBuyers)

    setLoading(false)
  }

  const handleAddLineItem = () => {
    setLineItems([...lineItems, { id: Date.now(), material_id: materialTypes[0]?.id || "", quantity: "", unit_price: "" }])
  }

  const handleRemoveLineItem = (idToRemove: number) => {
    if (lineItems.length > 1) {
      setLineItems(lineItems.filter(item => item.id !== idToRemove))
    }
  }

  const handleLineItemChange = (index: number, field: string, value: string) => {
    const newItems = [...lineItems]
    newItems[index] = { ...newItems[index], [field]: value }
    setLineItems(newItems)
    
    // Clear item error if they start typing
    if (errors.items && errors.items[index]) {
      const newErrors = [...errors.items]
      newErrors[index] = ""
      setErrors({ ...errors, items: newErrors })
    }
  }

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelection(e.dataTransfer.files[0])
    }
  }

  const handleFileSelection = (file: File) => {
    setPhotoFile(file)
    const objectUrl = URL.createObjectURL(file)
    setPhotoPreview(objectUrl)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!org) return
    
    // Validate
    let isValid = true
    const newErrors: {buyer?: string, items?: string[], general?: string} = { items: [] }
    
    if (!selectedBuyer) {
      newErrors.buyer = "Please select a buyer organization"
      isValid = false
    }

    let totalAmount = 0
    const itemsToInsert: any[] = []

    lineItems.forEach((item, idx) => {
      const qty = parseFloat(item.quantity)
      const price = parseFloat(item.unit_price)
      
      if (isNaN(qty) || qty <= 0 || isNaN(price) || price < 0) {
        if (!newErrors.items) newErrors.items = []
        newErrors.items[idx] = "Invalid quantity or price"
        isValid = false
      } else {
        const priceCents = Math.floor(price * 100)
        const lineTotalCents = Math.floor(qty * priceCents)
        totalAmount += lineTotalCents
        
        itemsToInsert.push({
          material_type_id: item.material_id,
          quantity: qty,
          unit_price: priceCents,
          line_total: lineTotalCents
        })
      }
    })

    if (totalAmount <= 0) {
      newErrors.general = "Total amount must be greater than 0"
      isValid = false
    }

    if (!isValid) {
      setErrors(newErrors)
      return
    }

    setIsSubmitting(true)
    setErrors({})
    
    try {
      // 1. Upload photo to Cloudinary
      let photoUrl = null
      if (photoFile) {
        const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || 'demo'
        const apiKey = process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY || ''
        const timestamp = Math.round(new Date().getTime() / 1000)

        // Fetch signature from secure backend
        const signRes = await fetch('/api/cloudinary/sign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paramsToSign: { timestamp } })
        })
        const signData = await signRes.json()

        if (!signRes.ok || !signData.signature) {
          throw new Error("Failed to get secure upload signature. Check your CLOUDINARY_API_SECRET.")
        }

        const formData = new FormData()
        formData.append('file', photoFile)
        formData.append('api_key', apiKey)
        formData.append('timestamp', timestamp.toString())
        formData.append('signature', signData.signature)
        
        const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
          method: 'POST',
          body: formData
        })
        if (res.ok) {
          const data = await res.json()
          photoUrl = data.secure_url
        } else {
          const errText = await res.text()
          console.error("Cloudinary error:", errText)
          throw new Error("Cloudinary secure upload failed")
        }
      }

      // 2. Create Event
      const { data: evtData, error: evtErr } = await supabase.from('collection_events').insert({
        seller_org_id: org.id,
        buyer_org_id: selectedBuyer,
        source_type: 'aggregator_sale',
        status: 'pending', 
        total_amount: totalAmount,
        photo_url: photoUrl
      }).select().single()
      
      if (evtErr) throw evtErr

      // 3. Create Line Items
      const formattedItems = itemsToInsert.map(item => ({
        ...item,
        collection_event_id: evtData.id
      }))
      
      const { error: itemsErr } = await supabase.from('collection_event_items').insert(formattedItems)
      if (itemsErr) throw itemsErr

      // 4. Trigger STK Push
      const { data: buyerOrg } = await supabase.from('organizations').select('contact_phone').eq('id', selectedBuyer).single()
      
      const stkRes = await fetch('/api/payhero/stk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: totalAmount / 100, 
          phone: buyerOrg?.contact_phone || '', 
          collection_event_id: evtData.id
        })
      })

      if (!stkRes.ok) {
        // Soft error, event is created but payment failed to trigger
        console.warn("M-Pesa STK push trigger failed")
      }

      // Redirect to dashboard on success
      router.push("/dashboard")
      
    } catch (error: any) {
      setErrors({ general: error.message || "Failed to log collection event" })
      setIsSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-kraft">
        <Loader2 className="h-8 w-8 animate-spin text-ledger-ink/50" />
      </div>
    )
  }

  const formTotalAmount = lineItems.reduce((acc, item) => {
    const qty = parseFloat(item.quantity) || 0
    const priceKES = parseFloat(item.unit_price) || 0
    const priceCents = Math.floor(priceKES * 100)
    return acc + Math.floor(qty * priceCents)
  }, 0)

  return (
    <div className="min-h-screen bg-kraft flex flex-col relative pb-32">
      {/* Header */}
      <header className="border-b border-ledger-ink/10 bg-white/40 sticky top-0 z-20 backdrop-blur-md">
        <div className="max-w-2xl mx-auto px-5 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-ledger-ink/5 transition-colors">
              <ArrowLeft className="w-4 h-4 text-ledger-ink" />
            </Link>
            <div>
              <h1 className="font-serif text-lg text-ledger-ink">Log Collection</h1>
              <p className="text-[10px] uppercase tracking-widest text-ledger-ink/50 font-mono">
                {org?.name}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Form Area */}
      <main className="flex-1 max-w-2xl w-full mx-auto px-5 pt-8 pb-10">
        
        {errors.general && (
          <div className="mb-6 bg-scrap-rust/10 border border-scrap-rust/20 text-scrap-rust px-4 py-3 rounded-lg text-sm text-center font-mono">
            {errors.general}
          </div>
        )}

        <div className="space-y-10">
          
          {/* Section: Line Items */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-serif text-xl text-ledger-ink">Materials</h2>
                <p className="text-xs text-ledger-ink/60 mt-1">What are you selling today?</p>
              </div>
            </div>

            <div className="space-y-3">
              {lineItems.map((item, index) => {
                const itemError = errors.items?.[index]
                const lineQty = parseFloat(item.quantity) || 0
                const linePrice = parseFloat(item.unit_price) || 0
                const lineTotal = lineQty * linePrice

                return (
                  <div key={item.id} className={`bg-white border ${itemError ? 'border-scrap-rust shadow-[0_0_0_1px_rgba(196,77,52,0.2)]' : 'border-ledger-ink/10'} rounded-xl p-4 transition-all relative overflow-hidden group`}>
                    
                    <div className="flex gap-4">
                      {/* Material Type */}
                      <div className="flex-1 space-y-1.5">
                        <label className="text-[10px] uppercase tracking-widest text-ledger-ink/50 font-mono">Type</label>
                        <select 
                          className="w-full bg-transparent outline-none font-sans text-sm text-ledger-ink border-b border-dashed border-ledger-ink/20 pb-1 focus:border-crate-blue"
                          value={item.material_id}
                          onChange={(e) => handleLineItemChange(index, "material_id", e.target.value)}
                        >
                          {materialTypes.map(mt => (
                            <option key={mt.id} value={mt.id}>{mt.display_name} ({mt.code})</option>
                          ))}
                        </select>
                      </div>

                      {/* Quantity */}
                      <div className="w-20 space-y-1.5">
                        <label className="text-[10px] uppercase tracking-widest text-ledger-ink/50 font-mono">Qty (kg)</label>
                        <input 
                          type="number" step="any" min="0" placeholder="0.0"
                          className="w-full bg-transparent outline-none font-mono text-sm text-ledger-ink border-b border-dashed border-ledger-ink/20 pb-1 focus:border-crate-blue"
                          value={item.quantity}
                          onChange={(e) => handleLineItemChange(index, "quantity", e.target.value)}
                        />
                      </div>

                      {/* Unit Price */}
                      <div className="w-24 space-y-1.5">
                        <label className="text-[10px] uppercase tracking-widest text-ledger-ink/50 font-mono">Unit (KES)</label>
                        <input 
                          type="number" step="any" min="0" placeholder="0"
                          className="w-full bg-transparent outline-none font-mono text-sm text-ledger-ink border-b border-dashed border-ledger-ink/20 pb-1 focus:border-crate-blue"
                          value={item.unit_price}
                          onChange={(e) => handleLineItemChange(index, "unit_price", e.target.value)}
                        />
                      </div>
                    </div>

                    {/* Footer of the row */}
                    <div className="flex justify-between items-center mt-4 pt-3 border-t border-ledger-ink/5">
                      {itemError ? (
                        <p className="text-[10px] text-scrap-rust font-mono">{itemError}</p>
                      ) : (
                        <p className="text-[10px] text-ledger-ink/40 font-mono">Line Total: KES {lineTotal.toLocaleString()}</p>
                      )}
                      
                      {lineItems.length > 1 && (
                        <button 
                          type="button" 
                          onClick={() => handleRemoveLineItem(item.id)}
                          className="text-ledger-ink/30 hover:text-scrap-rust transition-colors p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            <button 
              type="button" 
              onClick={handleAddLineItem} 
              className="flex items-center gap-2 text-sm text-crate-blue font-medium hover:opacity-80 transition-opacity px-2 py-3"
            >
              <div className="w-6 h-6 rounded bg-crate-blue/10 flex items-center justify-center">
                <Plus className="w-4 h-4" />
              </div>
              Add another material
            </button>
          </section>

          {/* Section: Buyer */}
          <section className="space-y-4 pt-6 border-t border-dashed border-ledger-ink/10">
            <div>
              <h2 className="font-serif text-xl text-ledger-ink">Buyer</h2>
              <p className="text-xs text-ledger-ink/60 mt-1">Select the recycler receiving this stock</p>
            </div>
            
            <div className={`bg-white border ${errors.buyer ? 'border-scrap-rust shadow-[0_0_0_1px_rgba(196,77,52,0.2)]' : 'border-ledger-ink/10'} rounded-xl relative`}>
              <div 
                className="w-full bg-transparent px-4 h-14 flex items-center justify-between cursor-pointer text-sm font-sans"
                onClick={() => setShowBuyerDropdown(!showBuyerDropdown)}
              >
                 <span className={selectedBuyer ? "text-ledger-ink" : "text-ledger-ink/50"}>
                   {selectedBuyer ? buyers.find(b => b.id === selectedBuyer)?.name : "Search or select a buyer..."}
                 </span>
                 <svg width="12" height="8" viewBox="0 0 12 8" fill="none" className={`transition-transform duration-200 ${showBuyerDropdown ? 'rotate-180' : ''}`}>
                   <path d="M1 1.5L6 6.5L11 1.5" stroke="#1c2120" strokeOpacity="0.4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                 </svg>
              </div>
              
              {showBuyerDropdown && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowBuyerDropdown(false)} />
                  <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-ledger-ink/10 rounded-xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] z-50 overflow-hidden flex flex-col max-h-[300px]">
                    <div className="p-2 border-b border-ledger-ink/5 shrink-0 bg-white">
                      <input 
                        type="text" 
                        placeholder="Type to search..." 
                        autoFocus
                        className="w-full bg-ledger-ink/5 rounded-lg px-3 py-2.5 text-sm outline-none font-sans text-ledger-ink focus:ring-1 focus:ring-crate-blue placeholder:text-ledger-ink/40"
                        value={buyerSearch}
                        onChange={(e) => setBuyerSearch(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                    <div className="overflow-y-auto p-1 bg-white">
                      {buyers.filter(b => b.name.toLowerCase().includes(buyerSearch.toLowerCase())).length === 0 ? (
                        <p className="p-4 text-xs text-ledger-ink/50 text-center font-mono">No buyers found</p>
                      ) : (
                        buyers.filter(b => b.name.toLowerCase().includes(buyerSearch.toLowerCase())).map(b => (
                          <div 
                            key={b.id}
                            className={`px-3 py-3 rounded-lg text-sm cursor-pointer transition-colors ${selectedBuyer === b.id ? 'bg-crate-blue/5 text-crate-blue font-medium' : 'text-ledger-ink hover:bg-ledger-ink/5'}`}
                            onClick={() => {
                              setSelectedBuyer(b.id)
                              setShowBuyerDropdown(false)
                              setBuyerSearch("")
                              if (errors.buyer) setErrors({ ...errors, buyer: undefined })
                            }}
                          >
                            {b.name}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
            {errors.buyer && (
              <p className="text-[10px] text-scrap-rust font-mono pl-1">{errors.buyer}</p>
            )}
          </section>

          {/* Section: Photo Upload */}
          <section className="space-y-4 pt-6 border-t border-dashed border-ledger-ink/10">
            <div>
              <h2 className="font-serif text-xl text-ledger-ink">Verification Photo</h2>
              <p className="text-xs text-ledger-ink/60 mt-1">Upload a receipt or scale reading (optional)</p>
            </div>

            <div 
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleFileDrop}
              className="bg-white border-2 border-dashed border-ledger-ink/10 hover:border-crate-blue/30 rounded-xl p-8 flex flex-col items-center justify-center text-center transition-colors relative overflow-hidden group"
            >
              <input 
                type="file" 
                accept="image/*"
                onChange={(e) => e.target.files && handleFileSelection(e.target.files[0])}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              
              {photoPreview ? (
                <div className="space-y-3 relative z-0">
                  <div className="w-20 h-20 mx-auto rounded-lg overflow-hidden border border-ledger-ink/10 shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-ledger-ink">{photoFile?.name}</p>
                    <p className="text-[10px] text-ledger-ink/50 font-mono mt-1">Click or drag to replace</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 relative z-0">
                  <div className="w-12 h-12 mx-auto rounded-full bg-ledger-ink/5 flex items-center justify-center group-hover:bg-crate-blue/5 group-hover:text-crate-blue transition-colors text-ledger-ink/40">
                    <UploadCloud className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-ledger-ink">Click to upload or drag & drop</p>
                    <p className="text-[10px] text-ledger-ink/50 font-mono mt-1">JPEG, PNG up to 5MB</p>
                  </div>
                </div>
              )}
            </div>
          </section>

        </div>
      </main>

      {/* Sticky Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-ledger-ink/10 p-4 pb-safe z-30 shadow-[0_-4px_20px_rgba(0,0,0,0.03)]">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-6">
          <div className="flex-1">
            <p className="text-[10px] uppercase tracking-widest text-ledger-ink/50 font-mono mb-0.5">Manifest Total</p>
            <p className="font-mono text-2xl font-bold text-ledger-ink">
              KES {(formTotalAmount / 100).toLocaleString()}
            </p>
          </div>
          <button 
            onClick={handleSubmit}
            disabled={isSubmitting || formTotalAmount <= 0}
            className="h-14 px-8 bg-crate-blue hover:bg-crate-blue-dark text-white rounded-xl font-sans text-[15px] font-medium transition-colors disabled:opacity-70 shadow-sm flex items-center justify-center gap-2 min-w-[180px]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Processing
              </>
            ) : (
              "Submit & Request"
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
