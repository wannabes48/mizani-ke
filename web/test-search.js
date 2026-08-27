const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'dummy';
const supabase = createClient(supabaseUrl, supabaseKey);

async function testSearch() {
  const { data: orgs } = await supabase.from('organizations').select('*').eq('org_type', 'aggregator');
  console.log("Total aggregators in DB:", orgs.length);
  if (orgs.length > 0) {
    const org = orgs[0];
    console.log("Sample aggregator:", org);

    // Now test the exact logic from the frontend
    const query = org.contact_phone;
    console.log("Testing search query:", query);
    
    const isPhoneSearch = query.trim().match(/^[\+\d]+$/)
    let orgQuery = supabase.from('organizations').select('*').eq('org_type', 'aggregator')
    
    if (isPhoneSearch) {
      const searchPhone = query.trim().startsWith('+') ? query.trim() : `+254${query.trim().replace(/^0/, '')}`
      console.log("searchPhone parsed as:", searchPhone);
      orgQuery = orgQuery.eq('contact_phone', searchPhone)
    } else {
      orgQuery = orgQuery.ilike('name', `%${query.trim()}%`)
    }

    const { data: orgData, error: orgErr } = await orgQuery
    if (orgErr) {
      console.log("Error from DB:", orgErr);
    } else {
      console.log("Results from DB:", orgData.length, "rows");
      if (orgData.length > 0) {
        console.log("Found:", orgData[0].name);
      }
    }
  }
}
testSearch();
