import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "react-router-dom"
import { api } from "./api"
import { keys } from "./queries"
import type { Difficulty, Quiz } from "./types"

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  basic: "Básico",
  intermediate: "Intermedio",
  advanced: "Avanzado",
}

export const percent = (score: number, total: number) => (total ? Math.round((score / total) * 100) : 0)

/** Genera un quiz y navega a él. Tarda varios segundos: el modelo redacta las preguntas. */
export function useCreateQuiz() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: api.createQuiz,
    onSuccess: (quiz: Quiz) => {
      qc.setQueryData(keys.quiz(quiz.id), quiz)
      qc.invalidateQueries({ queryKey: keys.quizzes })
      navigate(`/quiz/${quiz.id}`)
    },
  })
}
