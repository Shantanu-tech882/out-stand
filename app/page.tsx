import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { FIREBASE_SESSION_COOKIE_NAME } from "@/lib/firebase/auth-constants";

export default async function Home() {
  const cookieStore = await cookies();
  const hasSessionCookie = Boolean(
    cookieStore.get(FIREBASE_SESSION_COOKIE_NAME)?.value
  );

  if (!hasSessionCookie) {
    redirect("/login");
  }

  const { user } = await getAuthenticatedUser();
  redirect(user ? "/dashboard" : "/login?session_expired=1");
}
