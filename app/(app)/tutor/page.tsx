import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { getUserSubscription } from "@/lib/ai/subscription-engine";
import { TutorClient } from "./tutor-client";

export default async function TutorPage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const subjects = await prisma.subject.findMany({
    where: { userId: user.id },
    include: { topics: true },
    orderBy: { name: "asc" },
  });

  const subscription = await getUserSubscription(user.id, user.email, {
    isEmailVerified: user.emailVerified,
  });

  return <TutorClient initialSubjects={subjects} initialSubscription={subscription} />;
}
