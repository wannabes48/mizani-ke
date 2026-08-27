"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Loader2, AlertTriangle, ShieldCheck, FileText, CheckCircle2 } from "lucide-react"

export default function AdminDashboardPage() {
  const router = useRouter()
  const supabase = createClient()
  
  const [isLoading, setIsLoading] = useState(true)
  const [adminUser, setAdminUser] = useState<any>(null)
  const [activeTab, setActiveTab] = useState<'unmatched' | 'adjustments' | 'scores'>('unmatched')
  
  // Data State
  const [unmatchedTxns, setUnmatchedTxns] = useState<any[]>([])
  const [adjustments, setAdjustments] = useState<any[]>([])
  const [aggregators, setAggregators] = useState<any[]>([])
  const [overridesLog, setOverridesLog] = useState<any[]>([])

  // Modal State
  const [isReconcileModalOpen, setIsReconcileModalOpen] = useState(false)
  const [selectedTxn, setSelectedTxn] = useState<any>(null)
  const [targetOrgId, setTargetOrgId] = useState("")
  const [reconcileReason, setReconcileReason] = useState("")

  const [isOverrideModalOpen, setIsOverrideModalOpen] = useState(false)
  const [selectedOrg, setSelectedOrg] = useState<any>(null)
  const [newScore, setNewScore] = useState("")
  const [overrideReason, setOverrideReason] = useState("")

  const [modalLoading, setModalLoading] = useState(false)

  useEffect(() => {
    checkAdmin()
  }, [])

  const checkAdmin = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || user.email !== 'sirodaniel48@gmail.com') {
      router.push("/admin/login")
      return
    }

    const { data: profile } = await supabase.from('users').select('*').eq('id', user.id).single()
    if (!profile || profile.role !== 'admin') {
      router.push("/admin/login")
      return
    }

    setAdminUser(profile)
    loadData()
  }

  const loadData = async () => {
    setIsLoading(true)
    
    // Unmatched Transactions
    const { data: txns } = await supabase
      .from('ledger_transactions')
      .select('*')
      .is('organization_id', null)
      .order('created_at', { ascending: false })
    
    // Adjustments Audit
    const { data: adjs } = await supabase
      .from('manual_adjustments')
      .select('*, users(full_name), ledger_transactions(amount, direction, source)')
      .order('created_at', { ascending: false })

    // Aggregators & Scores
    const { data: orgs } = await supabase
      .from('organizations')
      .select('*, credit_scores(*)')
      .eq('org_type', 'aggregator')
      
    // Overrides Audit
    const { data: overs } = await supabase
      .from('score_overrides')
      .select('*, users(full_name), organizations(name)')
      .order('created_at', { ascending: false })

    setUnmatchedTxns(txns || [])
    setAdjustments(adjs || [])
    
    // Sort so organizations have their current score easily accessible
    const processedOrgs = (orgs || []).map(o => ({
      ...o,
      currentScore: o.credit_scores?.find((s: any) => s.is_current)
    }))
    setAggregators(processedOrgs)
    setOverridesLog(overs || [])
    
    setIsLoading(false)
  }

  // --- Handlers ---

  const handleReconcileSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedTxn || !targetOrgId || !reconcileReason) return
    setModalLoading(true)
    try {
      // 1. Update Txn
      await supabase.from('ledger_transactions').update({ organization_id: targetOrgId }).eq('id', selectedTxn.id)
      // 2. Create Audit log
      await supabase.from('manual_adjustments').insert({
        ledger_transaction_id: selectedTxn.id,
        admin_user_id: adminUser.id,
        reason: reconcileReason
      })
      
      setIsReconcileModalOpen(false)
      loadData()
    } catch (err) {
      alert("Error reconciling transaction.")
    } finally {
      setModalLoading(false)
    }
  }

  const handleOverrideSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedOrg || !newScore || !overrideReason) return
    setModalLoading(true)
    
    try {
      const oldScoreVal = selectedOrg.currentScore?.score || 0
      
      // 1. Log the override
      await supabase.from('score_overrides').insert({
        organization_id: selectedOrg.id,
        admin_user_id: adminUser.id,
        previous_score: oldScoreVal,
        new_score: parseInt(newScore),
        reason: overrideReason
      })

      // 2. Archive old score if exists
      if (selectedOrg.currentScore) {
        await supabase.from('credit_scores').update({ is_current: false }).eq('id', selectedOrg.currentScore.id)
      }

      // 3. Insert new manual score
      await supabase.from('credit_scores').insert({
        organization_id: selectedOrg.id,
        score: parseInt(newScore),
        model_version: 'manual-override',
        is_current: true
      })
      
      setIsOverrideModalOpen(false)
      loadData()
    } catch (err) {
      alert("Error overriding score.")
    } finally {
      setModalLoading(false)
    }
  }

  if (isLoading) {
    return <div className="min-h-screen bg-black flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-white/50" /></div>
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white/80 font-sans pb-20">
      
      {/* Admin Header */}
      <header className="bg-black border-b border-white/10 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-scrap-rust" />
            <h1 className="font-mono text-sm uppercase tracking-widest text-white">Root Access <span className="text-white/30 ml-2">/</span> <span className="text-white/60 ml-2">{adminUser.full_name}</span></h1>
          </div>
          <button 
            onClick={() => supabase.auth.signOut().then(() => router.push('/admin/login'))}
            className="text-xs text-white/40 hover:text-white font-mono transition-colors"
          >
            Terminate Session
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 pt-12">
        
        {/* Tabs */}
        <div className="flex border-b border-white/10 mb-8">
          <button 
            onClick={() => setActiveTab('unmatched')}
            className={`px-6 py-4 font-mono text-xs uppercase tracking-widest transition-colors ${activeTab === 'unmatched' ? 'border-b-2 border-white text-white' : 'text-white/40 hover:text-white/80'}`}
          >
            Unmatched Txns {unmatchedTxns.length > 0 && <span className="ml-2 bg-scrap-rust text-white px-1.5 py-0.5 rounded-sm">{unmatchedTxns.length}</span>}
          </button>
          <button 
            onClick={() => setActiveTab('adjustments')}
            className={`px-6 py-4 font-mono text-xs uppercase tracking-widest transition-colors ${activeTab === 'adjustments' ? 'border-b-2 border-white text-white' : 'text-white/40 hover:text-white/80'}`}
          >
            Adjustment Log
          </button>
          <button 
            onClick={() => setActiveTab('scores')}
            className={`px-6 py-4 font-mono text-xs uppercase tracking-widest transition-colors ${activeTab === 'scores' ? 'border-b-2 border-white text-white' : 'text-white/40 hover:text-white/80'}`}
          >
            Score Overrides
          </button>
        </div>

        {/* Tab 1: Unmatched */}
        {activeTab === 'unmatched' && (
          <div className="space-y-4">
            {unmatchedTxns.length === 0 ? (
              <div className="border border-white/10 bg-white/5 rounded-sm p-12 text-center">
                <CheckCircle2 className="w-10 h-10 text-white/20 mx-auto mb-4" />
                <h3 className="font-mono text-lg text-white mb-2">Queue is Empty</h3>
                <p className="text-sm text-white/50">All ledger transactions are currently matched to organizations.</p>
              </div>
            ) : (
              <table className="w-full text-left text-sm font-mono bg-white/5 border border-white/10">
                <thead className="bg-black/50 text-white/50 border-b border-white/10">
                  <tr>
                    <th className="p-4 font-normal">Timestamp</th>
                    <th className="p-4 font-normal">Source</th>
                    <th className="p-4 font-normal">Ref</th>
                    <th className="p-4 font-normal text-right">Amount (KES)</th>
                    <th className="p-4 font-normal text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {unmatchedTxns.map(txn => (
                    <tr key={txn.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="p-4 text-white/70">{new Date(txn.created_at).toLocaleString()}</td>
                      <td className="p-4"><span className="px-2 py-1 bg-white/10 rounded-sm text-xs">{txn.source}</span></td>
                      <td className="p-4 text-white/70">{txn.external_reference || '--'}</td>
                      <td className="p-4 text-right text-scrap-rust font-bold">{(txn.amount / 100).toLocaleString()}</td>
                      <td className="p-4 text-right">
                        <button 
                          onClick={() => { setSelectedTxn(txn); setTargetOrgId(""); setReconcileReason(""); setIsReconcileModalOpen(true); }}
                          className="px-4 py-1.5 bg-white text-black hover:bg-white/80 transition-colors text-xs uppercase tracking-widest font-bold"
                        >
                          Reconcile
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Tab 2: Adjustments Log */}
        {activeTab === 'adjustments' && (
          <div className="space-y-4">
            {adjustments.length === 0 ? (
              <div className="border border-white/10 bg-white/5 rounded-sm p-12 text-center text-sm text-white/50 font-mono">
                No manual adjustments recorded.
              </div>
            ) : (
              <table className="w-full text-left text-sm font-mono bg-white/5 border border-white/10">
                <thead className="bg-black/50 text-white/50 border-b border-white/10">
                  <tr>
                    <th className="p-4 font-normal">Timestamp</th>
                    <th className="p-4 font-normal">Admin</th>
                    <th className="p-4 font-normal">Amount</th>
                    <th className="p-4 font-normal w-1/3">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {adjustments.map(adj => (
                    <tr key={adj.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="p-4 text-white/70">{new Date(adj.created_at).toLocaleString()}</td>
                      <td className="p-4 text-white">{adj.users?.full_name}</td>
                      <td className="p-4 text-white/70">{(adj.ledger_transactions?.amount / 100).toLocaleString()}</td>
                      <td className="p-4 text-white/50 truncate max-w-[300px]">{adj.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Tab 3: Score Overrides */}
        {activeTab === 'scores' && (
          <div className="space-y-12">
            
            {/* Aggregators Table */}
            <div>
              <h3 className="font-mono text-sm uppercase tracking-widest text-white/50 mb-4">Current Aggregator Scores</h3>
              <table className="w-full text-left text-sm font-mono bg-white/5 border border-white/10">
                <thead className="bg-black/50 text-white/50 border-b border-white/10">
                  <tr>
                    <th className="p-4 font-normal">Aggregator</th>
                    <th className="p-4 font-normal">Contact</th>
                    <th className="p-4 font-normal text-right">Current Score</th>
                    <th className="p-4 font-normal text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {aggregators.map(org => (
                    <tr key={org.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="p-4 text-white">{org.name}</td>
                      <td className="p-4 text-white/70">{org.contact_phone}</td>
                      <td className="p-4 text-right">
                        {org.currentScore ? (
                          <span className={`px-2 py-1 rounded-sm ${org.currentScore.model_version === 'manual-override' ? 'bg-scrap-rust/20 text-scrap-rust' : 'bg-white/10 text-white'}`}>
                            {org.currentScore.score} {org.currentScore.model_version === 'manual-override' && '(!)'}
                          </span>
                        ) : '--'}
                      </td>
                      <td className="p-4 text-right">
                        <button 
                          onClick={() => { setSelectedOrg(org); setNewScore(""); setOverrideReason(""); setIsOverrideModalOpen(true); }}
                          className="px-4 py-1.5 border border-scrap-rust text-scrap-rust hover:bg-scrap-rust hover:text-white transition-colors text-xs uppercase tracking-widest"
                        >
                          Override
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Overrides Log */}
            <div>
              <h3 className="font-mono text-sm uppercase tracking-widest text-white/50 mb-4">Override Audit Log</h3>
              {overridesLog.length === 0 ? (
                <div className="border border-white/10 bg-white/5 rounded-sm p-6 text-sm text-white/50 font-mono">
                  No score overrides recorded.
                </div>
              ) : (
                <table className="w-full text-left text-sm font-mono bg-white/5 border border-white/10">
                  <thead className="bg-black/50 text-white/50 border-b border-white/10">
                    <tr>
                      <th className="p-4 font-normal">Timestamp</th>
                      <th className="p-4 font-normal">Admin</th>
                      <th className="p-4 font-normal">Aggregator</th>
                      <th className="p-4 font-normal">Change</th>
                      <th className="p-4 font-normal w-1/3">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {overridesLog.map(log => (
                      <tr key={log.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="p-4 text-white/70">{new Date(log.created_at).toLocaleString()}</td>
                        <td className="p-4 text-white">{log.users?.full_name}</td>
                        <td className="p-4 text-white/70">{log.organizations?.name}</td>
                        <td className="p-4">
                          <span className="line-through text-white/30 mr-2">{log.previous_score}</span>
                          <span className="text-scrap-rust">{log.new_score}</span>
                        </td>
                        <td className="p-4 text-white/50 text-xs">{log.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            
          </div>
        )}
      </main>

      {/* --- MODALS --- */}
      
      {/* Reconcile Modal */}
      {isReconcileModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#111111] border border-white/10 w-full max-w-lg p-8 rounded-sm shadow-2xl">
            <div className="flex items-center gap-3 mb-6 border-b border-white/10 pb-4">
              <AlertTriangle className="w-5 h-5 text-scrap-rust" />
              <h2 className="font-mono uppercase tracking-widest text-white">Reconcile Transaction</h2>
            </div>
            <form onSubmit={handleReconcileSubmit} className="space-y-6">
              <div>
                <label className="text-[10px] uppercase tracking-[0.1em] text-white/50 font-mono mb-2 block">Amount</label>
                <div className="font-mono text-xl text-white">{(selectedTxn.amount/100).toLocaleString()} KES</div>
              </div>
              
              <div>
                <label className="text-[10px] uppercase tracking-[0.1em] text-white/50 font-mono mb-2 block">Assign to Organization</label>
                <select 
                  required
                  value={targetOrgId} 
                  onChange={e => setTargetOrgId(e.target.value)}
                  className="w-full bg-black border border-white/10 focus:border-white rounded-none px-3 h-12 outline-none font-mono text-sm text-white"
                >
                  <option value="" disabled>Select Aggregator...</option>
                  {aggregators.map(org => (
                    <option key={org.id} value={org.id}>{org.name} ({org.contact_phone})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] uppercase tracking-[0.1em] text-white/50 font-mono mb-2 block">Reconciliation Reason (Required)</label>
                <textarea 
                  required
                  value={reconcileReason}
                  onChange={e => setReconcileReason(e.target.value)}
                  className="w-full bg-black border border-white/10 focus:border-white rounded-none p-3 h-24 outline-none font-mono text-sm text-white resize-none"
                  placeholder="e.g. Matched manual M-Pesa deposit to correct aggregator."
                />
              </div>
              
              <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
                <button type="button" onClick={() => setIsReconcileModalOpen(false)} className="px-6 h-10 border border-white/10 text-white/60 hover:text-white font-mono text-xs uppercase tracking-widest">Cancel</button>
                <button type="submit" disabled={modalLoading} className="px-6 h-10 bg-white text-black hover:bg-white/80 font-mono text-xs uppercase tracking-widest disabled:opacity-50">
                  {modalLoading ? 'Committing...' : 'Commit Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Override Modal */}
      {isOverrideModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#111111] border border-scrap-rust/30 w-full max-w-lg p-8 rounded-sm shadow-2xl shadow-scrap-rust/5">
            <div className="flex items-center gap-3 mb-6 border-b border-white/10 pb-4">
              <AlertTriangle className="w-5 h-5 text-scrap-rust" />
              <h2 className="font-mono uppercase tracking-widest text-scrap-rust">Force Score Override</h2>
            </div>
            
            <div className="mb-6 bg-scrap-rust/10 p-4 border border-scrap-rust/20 text-xs font-mono text-scrap-rust">
              WARNING: This action bypasses the automated scoring model and creates a permanent audit record.
            </div>

            <form onSubmit={handleOverrideSubmit} className="space-y-6">
              <div className="flex justify-between items-center bg-black border border-white/10 p-4">
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-white/50 font-mono mb-1">Target</p>
                  <p className="font-mono text-white">{selectedOrg?.name}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-widest text-white/50 font-mono mb-1">Previous Score</p>
                  <p className="font-mono text-white text-xl">{selectedOrg?.currentScore?.score || '--'}</p>
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase tracking-[0.1em] text-white/50 font-mono mb-2 block">New Manual Score (0-100)</label>
                <input 
                  type="number" 
                  required
                  min="0"
                  max="100"
                  value={newScore}
                  onChange={e => setNewScore(e.target.value)}
                  className="w-full bg-black border border-white/10 focus:border-scrap-rust rounded-none px-3 h-12 outline-none font-mono text-sm text-white"
                />
              </div>

              <div>
                <label className="text-[10px] uppercase tracking-[0.1em] text-white/50 font-mono mb-2 block">Override Reason (Required)</label>
                <textarea 
                  required
                  value={overrideReason}
                  onChange={e => setOverrideReason(e.target.value)}
                  className="w-full bg-black border border-white/10 focus:border-scrap-rust rounded-none p-3 h-24 outline-none font-mono text-sm text-white resize-none"
                  placeholder="e.g. Compliance request #482"
                />
              </div>
              
              <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
                <button type="button" onClick={() => setIsOverrideModalOpen(false)} className="px-6 h-10 border border-white/10 text-white/60 hover:text-white font-mono text-xs uppercase tracking-widest">Cancel</button>
                <button type="submit" disabled={modalLoading} className="px-6 h-10 bg-scrap-rust text-white hover:bg-scrap-rust/80 font-mono text-xs uppercase tracking-widest disabled:opacity-50">
                  {modalLoading ? 'Executing...' : 'Force Override'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  )
}
