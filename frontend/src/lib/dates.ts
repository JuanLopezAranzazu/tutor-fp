import type { ChatSession } from "./types"

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** Agrupa conversaciones por antigüedad, conservando el orden recibido (más reciente primero). */
export function groupSessions(sessions: ChatSession[], now = new Date()) {
  const today = startOfDay(now)
  const DAY = 86_400_000
  const groups: { label: string; items: ChatSession[] }[] = [
    { label: "Hoy", items: [] },
    { label: "Ayer", items: [] },
    { label: "Últimos 7 días", items: [] },
    { label: "Anteriores", items: [] },
  ]
  for (const s of sessions) {
    if (s.pinned) continue
    const diff = Math.floor((today - startOfDay(new Date(s.updated_at))) / DAY)
    groups[diff <= 0 ? 0 : diff === 1 ? 1 : diff <= 7 ? 2 : 3].items.push(s)
  }
  return groups.filter((g) => g.items.length > 0)
}

const fmt = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" })
export const formatDateTime = (iso: string) => fmt.format(new Date(iso))
