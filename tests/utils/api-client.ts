export const QA_API_URL = (process.env.QA_API_URL ?? "http://127.0.0.1:4100").replace(/\/$/, "");
export const QA_FRONTEND_URL = (process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3100").replace(/\/$/, "");

export type ApiCallResult<T = any> = {
  status: number;
  json: { success?: boolean; data?: T; error?: string };
  headers: Headers;
};

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit & { token?: string; cookie?: string } = {},
): Promise<ApiCallResult<T>> {
  const headers = new Headers(options.headers);
  if (options.token) headers.set("Authorization", `Bearer ${options.token}`);
  if (options.cookie) headers.set("Cookie", options.cookie);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(`${QA_API_URL}${path}`, { ...options, headers });
  let json: any = {};
  try {
    json = await response.json();
  } catch {
    json = {};
  }
  return { status: response.status, json, headers: response.headers };
}

export async function loginViaApi(email: string, password: string): Promise<{ accessToken: string; user: any; cookie: string }> {
  const res = await apiRequest<{ accessToken: string; user: any }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (res.status !== 200 || !res.json.data?.accessToken) {
    throw new Error(`Login failed for ${email}: HTTP ${res.status} - ${res.json.error}`);
  }
  const setCookie = res.headers.get("set-cookie") ?? "";
  return {
    accessToken: res.json.data.accessToken,
    user: res.json.data.user,
    cookie: setCookie.split(";")[0] ?? "",
  };
}
