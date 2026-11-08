/** Preserve status codes without persisting provider response bodies or credentials. */
export class AiProviderError extends Error {
  constructor(
    public provider: "gemini" | "jev",
    public status: number,
  ) {
    super(`${provider}_http_${status}`);
  }
}

export const MAX_AI_ATTEMPTS = 5;
export const AI_LEASE_MS = 120_000;

/** Safe diagnostic codes; never store provider bodies, CV text or credentials. */
export function transientFailureReason(error: unknown): string | undefined {
  if (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name))
    return "ai_request_timeout";
  if (error instanceof TypeError) return "ai_connection_failed";
}

export function retryTime(
  error: unknown,
  attempts: number,
  now = Date.now(),
): string | undefined {
  const transient =
    error instanceof AiProviderError
      ? error.status === 408 || error.status === 429 || error.status >= 500
      : error instanceof TypeError ||
        (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name));
  if (!transient || attempts >= MAX_AI_ATTEMPTS) return;
  // One attempt per scheduled job; no hidden paid retry loop inside a request.
  return new Date(now + Math.min(30_000 * 2 ** (attempts - 1), 300_000)).toISOString();
}

export function aiJobDue(job: any, now = Date.now()): boolean {
  if (!job) return false;
  if (job.status === "pending") return true;
  const at =
    job.status === "retry_wait"
      ? job.nextRetryAt
      : job.status === "processing"
        ? job.leaseUntil
        : undefined;
  return (
    typeof at === "string" && Number.isFinite(Date.parse(at)) && Date.parse(at) <= now
  );
}
