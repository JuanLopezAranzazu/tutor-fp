import { useSyncExternalStore } from "react"
import type { Role, TokenPair } from "./types"

const KEY = "tutorfp.session"

interface Stored {
  access: string
  refresh: string
  role: Role
}

let state: Stored | null = read()
const listeners = new Set<() => void>()

function read(): Stored | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Stored) : null
  } catch {
    return null
  }
}

function emit() {
  listeners.forEach((l) => l())
}

export const sessionStore = {
  get: () => state,
  set(pair: TokenPair) {
    state = { access: pair.access_token, refresh: pair.refresh_token, role: pair.role }
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* almacenamiento no disponible: la sesión dura lo que dure la pestaña */
    }
    emit()
  },
  clear() {
    state = null
    try {
      localStorage.removeItem(KEY)
    } catch {
      /* noop */
    }
    emit()
  },
  subscribe(cb: () => void) {
    listeners.add(cb)
    return () => listeners.delete(cb)
  },
}

export function useStoredSession() {
  return useSyncExternalStore(sessionStore.subscribe, sessionStore.get)
}
