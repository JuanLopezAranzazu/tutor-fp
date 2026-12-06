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

export type Difficulty = "basic" | "intermediate" | "advanced"

export interface QuizResult {
  selected: number
  correct_index: number
  correct: boolean
  explanation: string
}

export interface QuizQuestion {
  index: number
  question: string
  options: string[]
  result: QuizResult | null
}

export interface QuizSummary {
  id: number
  topic_id: number | null
  topic_name: string
  difficulty: Difficulty
  created_at: string
  completed_at: string | null
  score: number | null
  total: number
  answered: number
}

export interface Quiz extends QuizSummary {
  questions: QuizQuestion[]
}

export interface AnswerResponse {
  correct: boolean
  correct_index: number
  explanation: string
  completed: boolean
  score: number | null
  total: number
}

export interface MyStats {
  totals: {
    conversations: number
    questions: number
    quizzes_started: number
    quizzes_completed: number
    avg_quiz_pct: number | null
    active_days: number
    streak: number
  }
  activity: { day: string; messages: number; quizzes: number }[]
  quiz_by_topic: { topic: string; topic_id: number | null; attempts: number; avg_pct: number; best_pct: number }[]
  quiz_trend: { id: number; day: string; topic: string; pct: number }[]
}

export interface CourseStats {
  users: { total: number; active: number; admins: number; new_30d: number }
  usage: { conversations: number; questions: number; questions_7d: number; active_users_7d: number }
  activity: { day: string; messages: number; users: number }[]
  quizzes: { started: number; completed: number; avg_pct: number | null }
  topics: { id: number; name: string; documents: number; chunks: number; quiz_attempts: number; avg_pct: number | null }[]
  top_sources: { title: string; citations: number }[]
}
