import type { User } from "./types"

export const displayName = (u?: Pick<User, "name" | "email"> | null) => u?.name?.trim() || u?.email || ""

export function initials(u?: Pick<User, "name" | "email"> | null): string {
  const name = u?.name?.trim()
  if (name) {
    const parts = name.split(/\s+/)
    return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase()
  }
  return (u?.email ?? "?").slice(0, 2).toUpperCase()
}
