import { sessionStore } from "./session"
import type {
  ChatMessage,
  ChatResponse,
  ChatSession,
  AdminUser,
  CourseStats,
  MyStats,
  AnswerResponse,
  Difficulty,
  Quiz,
  QuizSummary,
  DocumentRow,
  Role,
  TokenPair,
  Topic,
  User,
} from "./types"

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "/api"

/** Zona horaria del navegador: el servidor agrupa la actividad por día según ella. */
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function messageFrom(status: number, body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail
  if (typeof detail === "string") return detail
  if (Array.isArray(detail) && detail.length) return "Revisa los datos: hay campos con formato inválido."
  if (status === 0) return "No hay conexión con el servidor."
  if (status >= 500) return "El servidor tuvo un problema. Inténtalo de nuevo en unos segundos."
  return "Ocurrió un error inesperado."
}

/* ───────── Refresh de token (una sola petición en vuelo) ───────── */
let refreshing: Promise<boolean> | null = null

function refreshTokens(): Promise<boolean> {
  refreshing ??= (async () => {
    const current = sessionStore.get()
    if (!current) return false
    try {
      const res = await fetch(`${BASE}/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: current.refresh }),
      })
      if (!res.ok) throw new Error("refresh failed")
      sessionStore.set((await res.json()) as TokenPair)
      return true
    } catch {
      sessionStore.clear()
      return false
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}

interface Options {
  method?: string
  json?: unknown
  form?: FormData
  /** Rutas públicas (login/registro) no llevan token ni intentan refrescar. */
  auth?: boolean
}

async function request<T>(path: string, opts: Options = {}, retried = false): Promise<T> {
  const { method = "GET", json, form, auth = true } = opts
  const headers: Record<string, string> = {}
  if (json !== undefined) headers["Content-Type"] = "application/json"
  const token = sessionStore.get()?.access
  if (auth && token) headers.Authorization = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: form ?? (json !== undefined ? JSON.stringify(json) : undefined),
    })
  } catch {
    throw new ApiError(0, messageFrom(0, null))
  }

  if (res.status === 401 && auth && !retried && (await refreshTokens())) {
    return request<T>(path, opts, true)
  }
  if (res.status === 204) return undefined as T

  const body = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && auth) sessionStore.clear()
    throw new ApiError(res.status, messageFrom(res.status, body))
  }
  return body as T
}

/** Subida multipart con progreso (fetch aún no expone progreso de subida). */
function upload<T>(path: string, form: FormData, onProgress: (pct: number) => void, retried = false): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open("POST", `${BASE}${path}`)
    const token = sessionStore.get()?.access
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100))
    xhr.onerror = () => reject(new ApiError(0, messageFrom(0, null)))
    xhr.onload = async () => {
      let body: unknown = null
      try {
        body = JSON.parse(xhr.responseText)
      } catch {
        /* sin cuerpo JSON */
      }
      if (xhr.status === 401 && !retried && (await refreshTokens())) {
        upload<T>(path, form, onProgress, true).then(resolve, reject)
      } else if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as T)
      } else {
        reject(new ApiError(xhr.status, messageFrom(xhr.status, body)))
      }
    }
    xhr.send(form)
  })
}

/* ───────── Endpoints ───────── */
export const api = {
  login: (email: string, password: string) =>
    request<TokenPair>("/login", { method: "POST", json: { email, password }, auth: false }),
  register: (email: string, password: string, code?: string) =>
    request<TokenPair>("/register", {
      method: "POST",
      json: { email, password, code: code || undefined },
      auth: false,
    }),
  me: () => request<User>("/me"),
  updateProfile: (patch: { name?: string; email?: string; newPassword?: string; currentPassword?: string }) =>
    request<User>("/me", {
      method: "PATCH",
      json: {
        name: patch.name,
        email: patch.email,
        new_password: patch.newPassword,
        current_password: patch.currentPassword,
      },
    }),
  deleteAccount: (password: string) => request<void>("/me/delete", { method: "POST", json: { password } }),

  topics: () => request<Topic[]>("/topics"),
  createTopic: (name: string, description?: string) =>
    request<Topic>("/topics", { method: "POST", json: { name, description: description || null } }),
  updateTopic: (id: number, patch: { name?: string; description?: string }) =>
    request<Topic>(`/topics/${id}`, { method: "PATCH", json: patch }),
  deleteTopic: (id: number) => request<void>(`/topics/${id}`, { method: "DELETE" }),

  sessions: () => request<ChatSession[]>("/sessions"),
  messages: (sessionId: number) => request<ChatMessage[]>(`/sessions/${sessionId}/messages`),
  updateSession: (id: number, patch: { title?: string; pinned?: boolean }) =>
    request<ChatSession>(`/sessions/${id}`, { method: "PATCH", json: patch }),
  deleteSession: (id: number) => request<void>(`/sessions/${id}`, { method: "DELETE" }),
  chat: (message: string, sessionId: number | null, topicId: number | null) =>
    request<ChatResponse>("/chat", {
      method: "POST",
      json: { message, session_id: sessionId, topic_id: topicId },
    }),

  myStats: () => request<MyStats>(`/stats/me?tz=${encodeURIComponent(TZ)}`),
  courseStats: () => request<CourseStats>(`/admin/stats?tz=${encodeURIComponent(TZ)}`),

  quizzes: () => request<QuizSummary[]>("/quizzes"),
  quiz: (id: number) => request<Quiz>(`/quizzes/${id}`),
  createQuiz: (p: { topicId: number | null; count: number; difficulty: Difficulty }) =>
    request<Quiz>("/quizzes", { method: "POST", json: { topic_id: p.topicId, count: p.count, difficulty: p.difficulty } }),
  answerQuiz: (id: number, question: number, selected: number) =>
    request<AnswerResponse>(`/quizzes/${id}/answer`, { method: "POST", json: { question, selected } }),
  deleteQuiz: (id: number) => request<void>(`/quizzes/${id}`, { method: "DELETE" }),

  documents: () => request<DocumentRow[]>("/admin/documents"),
  uploadDocument: (
    data: { file: File; title: string; topicId: number },
    onProgress: (pct: number) => void,
  ) => {
    const form = new FormData()
    form.append("file", data.file)
    form.append("title", data.title)
    form.append("topic_id", String(data.topicId))
    return upload<{ id: number; chunks: number }>("/admin/documents", form, onProgress)
  },
  updateDocument: (id: number, patch: { title?: string; topicId?: number }) =>
    request<DocumentRow>(`/admin/documents/${id}`, {
      method: "PATCH",
      json: { title: patch.title, topic_id: patch.topicId },
    }),
  deleteDocument: (id: number) => request<void>(`/admin/documents/${id}`, { method: "DELETE" }),
  users: () => request<AdminUser[]>("/admin/users"),
  createUser: (email: string, password: string, role: Role) =>
    request<AdminUser>("/admin/users", { method: "POST", json: { email, password, role } }),
  updateUser: (id: number, patch: { role?: Role; active?: boolean; password?: string }) =>
    request<AdminUser>(`/admin/users/${id}`, { method: "PATCH", json: patch }),
  deleteUser: (id: number) => request<void>(`/admin/users/${id}`, { method: "DELETE" }),
}
