import { adminPasscode } from "./adminSession";
import type { QuizIn, QuizOut, QuizSummary } from "./quizTypes";

export class ApiError extends Error {
  status: number;
  detail: string;
  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

/** FastAPI reports validation problems as a list; turn either shape into text. */
function detailText(detail: unknown, fallback: string): string {
  if (typeof detail === "string") return detail;
  if (!Array.isArray(detail)) return fallback;
  return detail
    .map((d: { loc?: (string | number)[]; msg?: string }) => `${(d.loc ?? []).slice(1).join(" › ")}: ${d.msg ?? "invalid"}`)
    .join("; ");
}

async function req<T>(method: string, url: string, body?: unknown, passcode = adminPasscode.get()): Promise<T> {
  const headers: Record<string, string> = {};
  if (body) headers["content-type"] = "application/json";
  // Encoded because HTTP headers can't carry arbitrary Unicode.
  if (passcode) headers["x-admin-passcode"] = encodeURIComponent(passcode);
  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, detailText((data as { detail?: unknown }).detail, res.statusText));
  return data as T;
}

export const api = {
  checkPasscode: (passcode: string) => req<void>("GET", "/api/admin/check", undefined, passcode),
  listQuizzes: () => req<QuizSummary[]>("GET", "/api/quizzes"),
  getQuiz: (id: number) => req<QuizOut>("GET", `/api/quizzes/${id}`),
  createQuiz: (q: QuizIn) => req<QuizOut>("POST", "/api/quizzes", q),
  updateQuiz: (id: number, q: QuizIn) => req<QuizOut>("PUT", `/api/quizzes/${id}`, q),
  deleteQuiz: (id: number) => req<void>("DELETE", `/api/quizzes/${id}`),
  createGame: (quiz_id: number) => req<{ pin: string }>("POST", "/api/games", { quiz_id }),
};
