import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formats a subject, topic, or study task name to clean Title Case
 * while preserving well-known uppercase acronyms (e.g. DSA, AI, CS, ML, SQL, OS, API, OOP).
 */
export function formatAcademicName(name?: string | null): string {
  if (!name || typeof name !== "string") return "";
  const trimmed = name.trim();
  if (!trimmed) return "";

  // Common acronyms and abbreviations that should remain strictly uppercase
  const acronyms = new Set([
    "DSA", "AI", "ML", "CS", "IT", "SQL", "DBMS", "OS", "API",
    "OOP", "HTML", "CSS", "JS", "TS", "UI", "UX", "HTTP", "REST",
    "AWS", "GCP", "SM2", "SM-2", "XP", "IIT", "GATE", "GRE", "SAT",
    "CN", "COA", "DAA", "TOC", "CD", "SE", "OOPS"
  ]);

  return trimmed
    .split(/\s+/)
    .map((word) => {
      // Clean word without surrounding punctuation for acronym check
      const cleanWord = word.replace(/[^a-zA-Z0-9-]/g, "");
      const upper = cleanWord.toUpperCase();

      if (acronyms.has(upper)) {
        return word.replace(cleanWord, upper);
      }

      // Preserve any user-entered uppercase acronym (e.g. "TOC", "VLSI", "DAA", "NLP", "IOT")
      if (
        (word.length >= 2 && word === word.toUpperCase() && /[A-Z]/.test(word)) ||
        (cleanWord.length >= 2 && cleanWord === cleanWord.toUpperCase() && /[A-Z]/.test(cleanWord))
      ) {
        return word;
      }

      // Otherwise title-case: First character uppercase, rest lowercase
      if (word.length === 0) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}
