"use client";

export class ApiError extends Error {
  status: number;
  extra: Record<string, unknown>;
  constructor(status: number, message: string, extra: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export function getStoredActor(): string {
  if (typeof window === "undefined") return "Unknown";
  return localStorage.getItem("ct-actor") || "Unknown";
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "x-actor": getStoredActor(),
      ...init?.headers,
    },
  });
  const isJson = res.headers.get("content-type")?.includes("application/json");
  const body = isJson ? await res.json() : null;
  if (!res.ok) {
    const { error, ...extra } = (body ?? {}) as { error?: string } & Record<string, unknown>;
    throw new ApiError(res.status, error ?? `Request failed (${res.status})`, extra);
  }
  return body as T;
}
