const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321';
// Using Service Role key to bypass RLS for this test
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'dummy';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testImmutability() {
  console.log("Fetching a collection event to modify...");
  const { data: event, error: fetchErr } = await supabase
    .from('collection_events')
    .select('*')
    .limit(1)
    .single();
    
  if (fetchErr) {
    console.error("Error fetching event:", fetchErr);
    return;
  }
  
  if (!event) {
    console.error("No collection events found in DB to test with.");
    return;
  }
  
  console.log(`Found event ID: ${event.id} with amount ${event.total_amount}`);
  console.log(`Attempting to maliciously modify total_amount to 999999999...`);
  
  const { error: updateErr } = await supabase
    .from('collection_events')
    .update({ total_amount: 999999999 })
    .eq('id', event.id);
    
  if (updateErr) {
    console.log("✅ Immutability trigger worked! The database blocked the update.");
    console.log("Error from DB:", updateErr.message);
  } else {
    console.log("❌ Uh oh! The update went through. The trigger is not working.");
  }
}

testImmutability();
