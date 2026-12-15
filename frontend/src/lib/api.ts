export const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

type ApiResponse<T> = {
  success?: boolean;
  data?: T;
  error?: string;
};

export type StoredUser = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: string;
  permissions?: string[];
};

let refreshPromise: Promise<string | null> | null = null;

export function getStoredUser(): StoredUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem("estatezen_user");
  const token = window.localStorage.getItem("estatezen_token");
  if (!raw || !token) return null;
  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
}

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${apiBaseUrl}/api/auth/refresh`, {
      method: "POST",
      credentials: "include",
    })
      .then(async (response) => {
        if (!response.ok) return null;
        const refreshed = (await response.json()) as ApiResponse<{ accessToken: string; user: unknown }>;
        const nextToken = refreshed.data?.accessToken;
        if (!nextToken) return null;
        window.localStorage.setItem("estatezen_token", nextToken);
        if (refreshed.data?.user) window.localStorage.setItem("estatezen_user", JSON.stringify(refreshed.data.user));
        return nextToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = typeof window !== "undefined" ? window.localStorage.getItem("estatezen_token") : null;
  if (token && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);

  const request = () => fetch(`${apiBaseUrl}${path}`, { ...init, headers, credentials: "include" });
  const response = await request();
  const noRefresh = [
    "/api/auth/login",
    "/api/auth/register",
    "/api/auth/refresh",
    "/api/auth/verify-email",
    "/api/auth/verification/resend",
    "/api/auth/forgot-password",
    "/api/auth/reset-password",
  ].includes(path);
  if (response.status !== 401 || noRefresh) return response;

  const nextToken = await refreshAccessToken();
  if (!nextToken) {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("estatezen_token");
      window.localStorage.removeItem("estatezen_user");
    }
    return response;
  }
  headers.set("Authorization", `Bearer ${nextToken}`);
  return request();
}

async function compressImageIfNeeded(file: File): Promise<string> {
  const rawDataUri = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read selected file."));
    reader.readAsDataURL(file);
  });

  if (typeof document === "undefined" || file.size < 450 * 1024 || file.type === "image/svg+xml") {
    return rawDataUri;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(rawDataUri);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outputMime = file.type === "image/png" ? "image/webp" : "image/jpeg";
      const compressed = canvas.toDataURL(outputMime, 0.84);
      resolve(compressed.length < rawDataUri.length ? compressed : rawDataUri);
    };
    img.onerror = () => resolve(rawDataUri);
    img.src = rawDataUri;
  });
}

export async function uploadImageFile(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Image must be 5 MB or smaller.");
  }
  const dataUri = await compressImageIfNeeded(file);

  const response = await apiFetch("/api/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: dataUri, fileName: file.name }),
  });
  const payload = (await response.json()) as ApiResponse<{ url: string; relativeUrl: string }>;
  if (!response.ok || !payload.data?.url) {
    throw new Error(payload.error ?? "Image upload failed.");
  }
  return payload.data.url;
}

export async function logout(): Promise<void> {
  try {
    const response = await fetch(`${apiBaseUrl}/api/auth/logout`, { method: "POST", credentials: "include" });
    if (!response.ok) throw new Error("The server could not invalidate the current session.");
  } finally {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("estatezen_token");
      window.localStorage.removeItem("estatezen_user");
    }
  }
}
