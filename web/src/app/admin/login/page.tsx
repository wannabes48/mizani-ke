"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Loader2, ShieldAlert } from "lucide-react"

export default function AdminLoginPage() {
  const router = useRouter()
  const supabase = createClient()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Explicit hardcoded check as requested by spec
    if (email !== "sirodaniel48@gmail.com") {
      setError("Unauthorized access. Admin portal is restricted.")
      return
    }

    setIsLoading(true)
    setError("")

    try {
      // Attempt Sign In
      let { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password
      })

      if (signInError) {
        // If it fails, assume the user hasn't been created yet in the DB and create them
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email,
          password
        })

        if (signUpError) throw signUpError

        if (signUpData.user) {
          // Initialize their admin row in the users table
          await supabase.from('users').insert({
            id: signUpData.user.id,
            phone_number: 'admin_root', // unique placeholder
            full_name: 'Daniel Siro (Admin)',
            role: 'admin',
            is_verified: true
          })
          
          data = signUpData
        }
      }

      router.push('/admin')

    } catch (err: any) {
      setError(err.message || "Failed to authenticate.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-black p-6">
      <div className="w-full max-w-[400px]">
        <div className="bg-[#111111] border border-white/10 rounded-sm p-10 flex flex-col">
          <div className="flex items-center gap-3 mb-8">
            <ShieldAlert className="w-6 h-6 text-scrap-rust" />
            <span className="font-serif text-xl tracking-[0.2em] text-white">MIZANI <span className="text-white/40 font-mono text-sm tracking-normal ml-2">Root Access</span></span>
          </div>
          
          <form onSubmit={handleLogin} className="flex-1 flex flex-col">
            {error && (
              <div className="mb-6 bg-scrap-rust/10 border border-scrap-rust/20 text-scrap-rust px-4 py-3 text-xs text-left font-mono">
                {error}
              </div>
            )}

            <div className="space-y-5">
              <div>
                <label className="text-[10px] uppercase tracking-[0.1em] text-white/50 font-mono mb-2 block">
                  Admin Email
                </label>
                <input 
                  type="email" 
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-black border border-white/10 focus:border-white rounded-none px-3 h-12 outline-none font-mono text-sm text-white transition-colors"
                />
              </div>

              <div>
                <label className="text-[10px] uppercase tracking-[0.1em] text-white/50 font-mono mb-2 block">
                  Password
                </label>
                <input 
                  type="password" 
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-black border border-white/10 focus:border-white rounded-none px-3 h-12 outline-none font-mono text-sm text-white transition-colors"
                />
              </div>
            </div>

            <button 
              type="submit" 
              disabled={isLoading}
              className="w-full mt-10 h-12 bg-white hover:bg-white/90 text-black font-sans text-sm font-medium transition-colors disabled:opacity-70 flex items-center justify-center rounded-none"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : "Authenticate"}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
