const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'dummy';
const supabase = createClient(supabaseUrl, supabaseKey);

async function testSignupSession() {
  const email = `user_testsession_${Date.now()}@mizani.ke`;
  const password = "123456";

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });

  console.log("Session after signup:", data.session ? "EXISTS" : "NULL");

  const { data: userData } = await supabase.auth.getUser();
  console.log("Current user:", userData.user ? userData.user.id : "NULL");
}

testSignupSession();
