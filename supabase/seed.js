import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.SUPABASE_URL || 'http://localhost:54321'
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'dummy_key'

const supabase = createClient(supabaseUrl, supabaseKey)

// Utility to generate random dates within the last N days
function getRandomDate(daysBack) {
  const date = new Date()
  date.setDate(date.getDate() - Math.floor(Math.random() * daysBack))
  return date.toISOString()
}

async function seed() {
  console.log('Starting seed process...')
  
  // 1. Insert Material Types
  console.log('Inserting Material Types...')
  const materialTypes = [
    { code: 'PET', display_name: 'PET Plastic', unit: 'kg', reference_price_per_unit: 2000, is_ewaste: false },
    { code: 'HDPE', display_name: 'HDPE Plastic', unit: 'kg', reference_price_per_unit: 3000, is_ewaste: false },
    { code: 'PAPER', display_name: 'Mixed Paper', unit: 'kg', reference_price_per_unit: 500, is_ewaste: false },
    { code: 'METAL_SCRAP', display_name: 'Metal Scrap', unit: 'kg', reference_price_per_unit: 5000, is_ewaste: false },
  ]
  const { data: mtData, error: mtErr } = await supabase.from('material_types').upsert(materialTypes, { onConflict: 'code' }).select()
  if (mtErr) throw mtErr
  
  // 2. Insert Recyclers (Buyers)
  console.log('Inserting Recyclers...')
  const recyclers = [
    { name: 'EcoPlastics Recyclers Ltd', org_type: 'recycler', county: 'Nairobi', contact_phone: '+254700111111' },
    { name: 'Nairobi Metal Works', org_type: 'recycler', county: 'Nairobi', contact_phone: '+254700222222' }
  ]
  const { data: recData, error: recErr } = await supabase.from('organizations').insert(recyclers).select()
  if (recErr) throw recErr

  // 3. Insert Aggregators
  console.log('Inserting 15 Aggregators & Mock Data...')
  const aggregators = Array.from({ length: 15 }).map((_, i) => {
    // Generate a unique 8-digit string for the phone
    const uniqueSuffix = Math.floor(10000000 + Math.random() * 90000000).toString()
    return {
      name: `Aggregator Business ${uniqueSuffix}`,
      org_type: 'aggregator',
      county: 'Nairobi',
      contact_phone: `+254${uniqueSuffix}`
    }
  })
  
  const { data: aggData, error: aggErr } = await supabase.from('organizations').insert(aggregators).select()
  if (aggErr) throw aggErr

  // 4. Generate Users & Events for each aggregator
  for (let i = 0; i < aggData.length; i++) {
    const agg = aggData[i]
    
    // Create User
    const { error: userErr } = await supabase.from('users').insert({
      phone_number: agg.contact_phone,
      full_name: `Owner of ${agg.name}`,
      role: 'aggregator_owner',
      organization_id: agg.id,
      is_verified: true
    })
    if (userErr) throw userErr

    // Generate 5-20 random collection events
    const numEvents = Math.floor(Math.random() * 15) + 5
    for (let j = 0; j < numEvents; j++) {
      const isNew = i < 3 // First 3 aggregators are "new" with short tenure (last 30 days)
      const daysBack = isNew ? 30 : 180
      const eventDate = getRandomDate(daysBack)
      
      const buyer = recData[Math.floor(Math.random() * recData.length)]
      const material = mtData[Math.floor(Math.random() * mtData.length)]
      
      const quantity = Math.floor(Math.random() * 500) + 50
      // Variance in price
      const priceVariance = (Math.random() * 0.4) - 0.2 // +/- 20%
      const unit_price = Math.floor(material.reference_price_per_unit * (1 + priceVariance))
      const total_amount = quantity * unit_price

      // Create Collection Event
      const { data: evtData, error: evtErr } = await supabase.from('collection_events').insert({
        seller_org_id: agg.id,
        buyer_org_id: buyer.id,
        source_type: 'aggregator_sale',
        status: 'verified',
        total_amount: total_amount,
        created_at: eventDate
      }).select().single()
      if (evtErr) throw evtErr

      // Create Line Item
      await supabase.from('collection_event_items').insert({
        collection_event_id: evtData.id,
        material_type_id: material.id,
        quantity: quantity,
        unit_price: unit_price,
        line_total: total_amount
      })

      // Create Ledger Transaction
      await supabase.from('ledger_transactions').insert({
        organization_id: agg.id,
        collection_event_id: evtData.id,
        direction: 'credit',
        amount: total_amount,
        source: 'simulated',
        created_at: eventDate
      })
    }
    
    // Call FastAPI Scoring Engine
    try {
      console.log(`Calling scoring engine for ${agg.name}...`)
      const res = await fetch(`http://127.0.0.1:8000/score/${agg.id}`, { method: 'POST' })
      if (!res.ok) {
        console.warn(`Scoring engine returned ${res.status}. Is it running at 127.0.0.1:8000?`)
      }
    } catch (e) {
      console.warn(`Failed to call scoring engine for ${agg.name}. Make sure it's running using uvicorn main:app.`)
    }
  }

  console.log('Seed process completed successfully!')
}

seed().catch(console.error)
