const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'dummy';
const supabase = createClient(supabaseUrl, supabaseKey);

async function testSignup() {
  const email = `user_testnewnumber_${Date.now()}@mizani.ke`;
  const password = "123456"; // 6 digits

  console.log("Attempting sign up with", email, password);
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });

  if (error) {
    console.error("SignUp Error:", error.message);
  } else {
    console.log("SignUp Success! User ID:", data.user?.id);
  }
}

testSignup();
