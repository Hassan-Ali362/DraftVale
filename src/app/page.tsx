import { redirect } from "next/navigation";

// The proxy routes "/" based on the session; this is a fallback.
export default function Home() {
  redirect("/documents");
}
