import type { Metadata } from "next"
import ReviewForm from "@modules/reviews/review-form"
export const metadata: Metadata = {title:"Write a review",robots:{index:false,follow:false},referrer:"no-referrer"}
export default function ReviewsPage() { return <ReviewForm /> }
