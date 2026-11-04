import { useQuery } from "@tanstack/react-query"
import { api } from "./api"

export const keys = {
  sessions: ["sessions"] as const,
  messages: (id: number) => ["messages", id] as const,
  topics: ["topics"] as const,
  documents: ["documents"] as const,
  users: ["users"] as const,
  myStats: ["stats", "me"] as const,
  courseStats: ["stats", "course"] as const,
  quizzes: ["quizzes"] as const,
  quiz: (id: number) => ["quiz", id] as const,
}

export const useSessions = () => useQuery({ queryKey: keys.sessions, queryFn: api.sessions })

export const useTopics = () =>
  useQuery({ queryKey: keys.topics, queryFn: api.topics, staleTime: 5 * 60_000 })

export const useDocuments = () => useQuery({ queryKey: keys.documents, queryFn: api.documents })

export const useUsers = () => useQuery({ queryKey: keys.users, queryFn: api.users })

export const useMyStats = () => useQuery({ queryKey: keys.myStats, queryFn: api.myStats, staleTime: 60_000 })
export const useCourseStats = (enabled: boolean) =>
  useQuery({ queryKey: keys.courseStats, queryFn: api.courseStats, staleTime: 60_000, enabled })

export const useQuizzes = () => useQuery({ queryKey: keys.quizzes, queryFn: api.quizzes })

/** Staleness infinito: los mensajes nuevos se añaden a la caché al enviar, sin volver a pedir el historial. */
export const useMessages = (sessionId: number | null) =>
  useQuery({
    queryKey: keys.messages(sessionId ?? 0),
    queryFn: () => api.messages(sessionId!),
    enabled: sessionId !== null,
    staleTime: Infinity,
  })
