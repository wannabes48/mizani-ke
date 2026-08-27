const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'dummy';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function testRLS() {
  // First, we need to sign in as the lender user.
  // We'll use the fixed master password we set up earlier: "mizani-mock-otp-123456" 
  // Wait, I didn't set a master password, I let them register with whatever PIN.
  // I will just create a new test lender user.
  const email = `user_testlender@mizani.ke`;
  const password = `123456`;
  
  const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
    email, password
  });
  
  if (signUpErr && !signUpErr.message.includes('already registered')) {
    console.error("Signup failed:", signUpErr);
    return;
  }
  
  const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
    email, password
  });
  
  if (signInErr) {
    console.error("Signin failed:", signInErr);
    return;
  }
  
  console.log("Signed in successfully as test lender!");
  
  // Now try to read organizations
  const { data: orgs, error: orgsErr } = await supabase
    .from('organizations')
    .select('*')
    .eq('org_type', 'aggregator');
    
  if (orgsErr) {
    console.error("RLS blocked reading organizations:", orgsErr);
  } else {
    console.log(`RLS allowed reading organizations! Found ${orgs.length} orgs.`);
    if (orgs.length > 0) {
      console.log("Sample:", orgs[0].contact_phone);
    }
  }
}
testRLS();
