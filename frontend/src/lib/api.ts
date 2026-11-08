export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public issues?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export async function api<T = any>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("X-VCS-Request", "1");
  if (options.body && !(options.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  const response = await fetch(`/api${url}`, {
    ...options,
    credentials: "include",
    headers,
  });
  const isJson = response.headers.get("content-type")?.includes("application/json");
  const data = isJson ? await response.json() : null;
  if (!response.ok)
    throw new ApiError(
      data?.message || `Không thể xử lý yêu cầu (HTTP ${response.status}).`,
      response.status,
      data?.issues,
    );
  if (!isJson)
    throw new ApiError("Máy chủ trả về dữ liệu không hợp lệ.", response.status);
  return data as T;
}
