const MAX_SAFE_MESSAGE_LEN = 300;

const SENSITIVE_PATTERNS: Array<[RegExp, string]> = [
  [/postgres(?:ql)?:\/\/[^\s"'<>]+/gi, "[REDACTED_DB_URL]"],
  [/redis(?:s)?:\/\/[^\s"'<>]+/gi, "[REDACTED_REDIS_URL]"],
  [/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]"],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}\b/g, "[REDACTED_JWT]"],
  [/\bAIza[0-9A-Za-z\-_]{20,}\b/g, "[REDACTED_API_KEY]"],
  [/\bsk-(?:ant-)?[A-Za-z0-9\-_]{16,}\b/g, "[REDACTED_API_KEY]"],
  [/\brzp_(?:live|test)_[A-Za-z0-9]{10,}\b/g, "[REDACTED_PAYMENT_KEY]"],
  [
    /((?:password|passwd|secret|token|api[_-]?key|cookie|authorization|x-cron-secret|database_url|direct_url)\s*[:=]\s*["']?)[^\s"',;}]+/gi,
    "$1[REDACTED]",
  ],
];

export interface SafeErrorLogPayload {
  name: string;
  code?: string;
  message: string;
}

export function redactSensitiveText(input: string, maxLength = MAX_SAFE_MESSAGE_LEN): string {
  let sanitized = input;
  for (const [pattern, replacement] of SENSITIVE_PATTERNS) {
    sanitized = sanitized.replace(pattern, replacement);
  }
  sanitized = sanitized.replace(/\s+/g, " ").trim();
  if (sanitized.length > maxLength) {
    return `${sanitized.slice(0, maxLength)}...[truncated]`;
  }
  return sanitized;
}

export function serializeSafeError(error: unknown): SafeErrorLogPayload {
  if (error instanceof Error) {
    const rawCode = (error as { code?: unknown }).code;
    const safeCode =
      typeof rawCode === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(rawCode)
        ? rawCode
        : undefined;
    return {
      name: error.name || "Error",
      ...(safeCode ? { code: safeCode } : {}),
      message: redactSensitiveText(error.message || "Unexpected error"),
    };
  }

  if (typeof error === "string") {
    return {
      name: "Error",
      message: redactSensitiveText(error),
    };
  }

  if (error && typeof error === "object") {
    const record = error as { name?: unknown; code?: unknown; message?: unknown };
    const safeCode =
      typeof record.code === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(record.code)
        ? record.code
        : undefined;
    const name = typeof record.name === "string" && record.name.trim() ? record.name.trim() : "Error";
    const msg =
      typeof record.message === "string" && record.message.trim()
        ? record.message
        : "Unexpected non-Error exception";
    return {
      name,
      ...(safeCode ? { code: safeCode } : {}),
      message: redactSensitiveText(msg),
    };
  }

  return {
    name: "UnknownError",
    message: "Unexpected error",
  };
}

export function logRouteError(route: string, error: unknown): void {
  console.error(`[${route}]`, serializeSafeError(error));
}
