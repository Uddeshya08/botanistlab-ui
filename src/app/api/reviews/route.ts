import { NextRequest, NextResponse } from "next/server"
import { sdk } from "@lib/config"
export async function POST(req: NextRequest) {
 if (req.headers.get("origin") !== req.nextUrl.origin) return NextResponse.json({message: "Invalid request origin."}, {status:403})
 try {
  const body = await req.text()
  if (body.length > 12000) return NextResponse.json({message: "Review is too long."}, {status:413})
  const data = await sdk.client.fetch("/reviews", {method:"POST",body:JSON.parse(body),cache:"no-store"})
  return NextResponse.json(data, {status:201,headers:{"Cache-Control":"no-store"}})
 } catch (error: any) {
  const status = Number(error.status)
  return NextResponse.json({message: status >= 400 && status < 500 ? error.message : "We couldn’t submit your review. Please try again."}, {status:status >= 400 && status < 500 ? status : 502})
 }
}
