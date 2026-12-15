import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FIREBASE_SESSION_COOKIE_NAME } from "@/lib/firebase/auth-constants";

export default async function Home() {
  const cookieStore = await cookies();
  const hasSessionCookie = Boolean(
    cookieStore.get(FIREBASE_SESSION_COOKIE_NAME)?.value
  );
  redirect(hasSessionCookie ? "/dashboard" : "/login");
}
