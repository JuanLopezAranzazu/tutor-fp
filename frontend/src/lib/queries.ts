import { useQuery } from "@tanstack/react-query"
import { api } from "./api"

export const keys = {
  sessions: ["sessions"] as const,
  messages: (id: number) => ["messages", id] as const,
  topics: ["topics"] as const,
  documents: ["documents"] as const,
  users: ["users"] as const,
}

export const useSessions = () => useQuery({ queryKey: keys.sessions, queryFn: api.sessions })

export const useTopics = () =>
  useQuery({ queryKey: keys.topics, queryFn: api.topics, staleTime: 5 * 60_000 })

export const useDocuments = () => useQuery({ queryKey: keys.documents, queryFn: api.documents })

export const useUsers = () => useQuery({ queryKey: keys.users, queryFn: api.users })

/** Staleness infinito: las fuentes de cada respuesta solo existen en caché, no las refrescamos. */
export const useMessages = (sessionId: number | null) =>
  useQuery({
    queryKey: keys.messages(sessionId ?? 0),
    queryFn: () => api.messages(sessionId!),
    enabled: sessionId !== null,
    staleTime: Infinity,
  })
