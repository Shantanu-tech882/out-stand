/**
 * Pure time-of-day greeting helper evaluated in the user's local timezone.
 */

export function getTimeBasedGreeting(date: Date = new Date()): string {
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const hour = safeDate.getHours();

  if (hour < 4) {
    return "Hello Night owl, ready to start";
  }
  if (hour < 11) {
    return "Morning rising sun";
  }
  if (hour < 16) {
    return "Afternoon, should we begin";
  }
  if (hour < 21) {
    return "Good evening, let's start the Tuition";
  }
  return "No pain ~ no Gain";
}

export function extractGreetingFirstName(userName?: string | null): string {
  if (typeof userName !== "string") {
    return "";
  }
  const trimmed = userName.trim();
  if (!trimmed) {
    return "";
  }
  return trimmed.split(/\s+/)[0] ?? "";
}
