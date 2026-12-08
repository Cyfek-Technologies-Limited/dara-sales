'use client'
import { useCallback, useEffect, useState } from 'react'
import { Pause, Play, LoaderCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'

export default function AccountAutomationControl() {
  const router=useRouter()
  const [paused,setPaused]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('')
  const load=useCallback(async()=>{
    try {
      const response=await fetch('/api/account/automation',{cache:'no-store',signal:AbortSignal.timeout(10000)})
      const result=await response.json()
      if(!response.ok)throw Error(result.error || 'Could not load account automation.')
      setPaused(result.paused)
    } catch(error){setError(error instanceof Error?error.message:'Could not load account automation.')}
  },[])
  useEffect(()=>{
    void load()
    const visible=()=>{if(document.visibilityState==='visible')void load()}
    document.addEventListener('visibilitychange',visible)
    return()=>document.removeEventListener('visibilitychange',visible)
  },[load])
  async function toggle() {
    if(busy || paused===null)return
    setBusy(true);setError('')
    try {
      const response=await fetch('/api/account/automation',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({paused:!paused})})
      const result=await response.json()
      if(!response.ok)throw Error(result.error || 'Could not update account automation.')
      setPaused(result.paused);router.refresh()
      window.dispatchEvent(new Event('dara-account-automation-changed'))
    } catch(error){setError(error instanceof Error?error.message:'Could not update account automation.')}
    finally{setBusy(false)}
  }
  return <div className="relative"><button id="account-automation-control" type="button" aria-label={paused?'Resume account automation':'Pause account automation'} onClick={()=>void toggle()} disabled={busy || paused===null} title="Pause or resume AI requests, automatic prospecting and emails for your account in this workspace. Your saved data is kept." className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50 ${paused?'border-amber-300 bg-amber-50 text-amber-900':'border-slate-300 bg-white text-[#0b1f3a]'}`}>{busy?<LoaderCircle className="size-4 animate-spin"/>:paused?<Play className="size-4"/>:<Pause className="size-4"/>}<span className="hidden sm:inline">{busy?'Updating…':paused?'Resume account':'Pause account'}</span><span className="sm:hidden">{busy?'…':paused?'Resume':'Pause'}</span></button>{paused && <p role="status" className="mt-1 max-w-60 text-[10px] text-amber-800">AI and automation paused. Data preserved.</p>}{error && <p role="alert" className="absolute right-0 top-full z-50 mt-2 w-64 rounded-lg border border-red-200 bg-white p-3 text-xs text-red-800 shadow-lg">{error}</p>}</div>
}
