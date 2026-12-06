import { useQuery, useQueryClient } from "@tanstack/react-query"
import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react"
import { api } from "./api"
import { sessionStore, useStoredSession } from "./session"
import type { Role, User } from "./types"

type Status = "loading" | "authenticated" | "anonymous" | "error"

interface AuthValue {
  status: Status
  user: User | null
  role: Role | null
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, code?: string) => Promise<void>
  logout: () => void
  retry: () => void
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const stored = useStoredSession()

  const me = useQuery({
    queryKey: ["me"],
    queryFn: api.me,
    enabled: !!stored,
    staleTime: Infinity,
    retry: false,
  })

  // Si los tokens desaparecen (logout o refresh fallido) se descarta toda la caché.
  useEffect(() => {
    if (!stored) qc.clear()
  }, [stored, qc])

  const login = useCallback(async (email: string, password: string) => {
    sessionStore.set(await api.login(email.trim(), password))
  }, [])

  const register = useCallback(async (email: string, password: string, code?: string) => {
    sessionStore.set(await api.register(email.trim(), password, code?.trim()))
  }, [])

  const logout = useCallback(() => sessionStore.clear(), [])

  const value = useMemo<AuthValue>(() => {
    let status: Status = "anonymous"
    if (stored) status = me.data ? "authenticated" : me.isError ? "error" : "loading"
    return {
      status,
      user: stored ? (me.data ?? null) : null,
      role: (me.data?.role ?? stored?.role) ?? null,
      login,
      register,
      logout,
      retry: () => void me.refetch(),
    }
  }, [stored, me, login, register, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>")
  return ctx
}
