function readApiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";
}

// Import-time value, frozen at module load. Prefer resolveApiBaseUrl() when the
// caller needs the value at call time (e.g. build-option assembly).
export const API_BASE_URL: string = readApiBaseUrl();

export function resolveApiBaseUrl(): string {
  return readApiBaseUrl();
}
