"use client"
import { useEffect, useState } from "react"
import { Star } from "lucide-react"
export default function ReviewForm() {
 const [token,setToken]=useState("")
 const [rating,setRating]=useState(0)
 const [hover,setHover]=useState(0)
 const [message,setMessage]=useState("")
 const [busy,setBusy]=useState(false)
 const [done,setDone]=useState(false)
 useEffect(()=>{setToken(location.hash.slice(1));if(!location.hash.slice(1)) setMessage("Open the full review link from your invitation or account orders.")},[])
 return <main className="mx-auto max-w-xl px-6 py-16 md:py-24 font-din-arabic text-black">
  <img src="/assets/Jardinlogoblack.svg" alt="Jardin Botanica" className="mx-auto mb-12 h-24 w-40 object-contain" />
  <h1 className="font-american-typewriter text-3xl mb-4">Write a product review</h1>
  <p className="text-black/60 mb-8">Share a little of your experience with us.</p>
  {token && !done && <form onSubmit={async event=>{
   event.preventDefault(); if(!rating){setMessage("Please choose a star rating.");return}
   const content=new FormData(event.currentTarget).get("content")
   setBusy(true);setMessage("Submitting your review…")
   try {
    const response=await fetch("/api/reviews",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token,rating,content})})
    const data=await response.json();setMessage(data.message || "Please try again.")
    if(response.ok || response.status===409){setDone(true);history.replaceState(null,"",location.pathname)}
   } catch {setMessage("We couldn’t submit your review. Please try again.")} finally {setBusy(false)}
  }}>
   <fieldset disabled={busy} className="mb-8"><legend className="mb-3">Your rating</legend>
    <div className="flex gap-2" onMouseLeave={()=>setHover(0)}>{[1,2,3,4,5].map(star=><button key={star} type="button" aria-label={star+" stars"} aria-pressed={rating===star} onClick={()=>setRating(star)} onMouseEnter={()=>setHover(star)} className="p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"><Star className="h-9 w-9" strokeWidth={1.2} fill={star<=(hover||rating)?"#9b7043":"none"} color="#9b7043" /></button>)}</div>
    <p className="mt-2 text-sm text-black/60" aria-live="polite">{rating?rating+" out of 5 stars":"Select a star"}</p>
   </fieldset>
   <label htmlFor="review-content">Your review</label>
   <textarea id="review-content" name="content" required maxLength={2000} rows={6} disabled={busy} className="mt-3 mb-6 w-full border border-black/20 bg-transparent p-4 focus:outline-black" />
   <button disabled={busy} type="submit" className="bg-black text-white px-8 py-4 tracking-wide hover:bg-black/80 transition-colors disabled:opacity-50">{busy?"Submitting…":"Submit review"}</button>
  </form>}
  <p role="status" className="mt-6">{message}</p>
 </main>
}
