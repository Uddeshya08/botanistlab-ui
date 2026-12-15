"use client"
import { useEffect, useState } from "react"
import { getOrderReviewLinks } from "@lib/data/orders"
export default function OrderReviewLinks({orderId}:{orderId:string}) {
 const [links,setLinks]=useState<Array<{title:string;url:string}>>([])
 useEffect(()=>{let active=true;getOrderReviewLinks(orderId).then(result=>{if(active)setLinks(result)}).catch(()=>{});return()=>{active=false}},[orderId])
 return <div className="flex flex-wrap gap-3">{links.map(link=><a key={link.url} href={link.url} className="font-din-arabic border border-black/20 px-6 py-3 text-sm hover:bg-black hover:text-white transition-colors">Write a review — {link.title}</a>)}</div>
}
