import { getToken } from "@/lib/session";

const API_BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/+$/, "");

export async function adminApi(path, { method = "GET", body } = {}) {
  const headers = { Authorization: `Bearer ${getToken()}` };
  let requestBody;
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    requestBody = JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE_URL}/api/admin${path}`, {
    method,
    headers,
    ...(requestBody !== undefined && { body: requestBody }),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok || data.success !== true) {
    throw new Error(data.message || "Admin request failed.");
  }
  return data;
}
