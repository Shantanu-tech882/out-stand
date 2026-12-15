import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FIREBASE_SESSION_COOKIE_NAME } from "@/lib/firebase/auth-constants";

export default function Home() {
  const hasSessionCookie = Boolean(
    cookies().get(FIREBASE_SESSION_COOKIE_NAME)?.value
  );
  redirect(hasSessionCookie ? "/dashboard" : "/login");
}
