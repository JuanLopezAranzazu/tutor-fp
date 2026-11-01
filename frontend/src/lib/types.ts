export type Role = "student" | "admin"

export interface User {
  id: number
  email: string
  name?: string | null
  role: Role
  created_at: string
}

export interface TokenPair {
  access_token: string
  refresh_token: string
  token_type: "bearer"
  role: Role
}

export interface Topic {
  id: number
  name: string
  description: string | null
}

export interface ChatSession {
  id: number
  title: string
  pinned: boolean
  updated_at: string
}

export interface ChatMessage {
  id: number | string
  sender: "user" | "assistant"
  content: string
  created_at: string
  sources?: string[]
}

export interface ChatResponse {
  session_id: number
  reply: string
  sources: string[]
}

export interface DocumentRow {
  id: number
  title: string
  topic_id: number
  topic_name: string
  chunks: number
}

export interface AdminUser extends User {
  active: boolean
  conversations: number
}
