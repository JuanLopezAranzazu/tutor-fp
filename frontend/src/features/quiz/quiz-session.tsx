import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRightIcon,
  CheckIcon,
  MessageCircleQuestionIcon,
  RotateCcwIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Markdown } from "@/components/markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ApiError, api } from "@/lib/api";
import { keys } from "@/lib/queries";
import { DIFFICULTY_LABEL, percent, useCreateQuiz } from "@/lib/quiz";
import type { Quiz, QuizQuestion } from "@/lib/types";
import { cn } from "@/lib/utils";

function QuestionCard({
  quizId,
  question,
  total,
  onNext,
  isLast,
}: {
  quizId: number;
  question: QuizQuestion;
  total: number;
  onNext: () => void;
  isLast: boolean;
}) {
  const qc = useQueryClient();
  const [selected, setSelected] = useState<string>("");
  const result = question.result;

  const answer = useMutation({
    mutationFn: () => api.answerQuiz(quizId, question.index, Number(selected)),
    onSuccess: (r) => {
      // Se guarda el resultado en caché: la pregunta pasa a "respondida" sin volver a pedir el quiz.
      qc.setQueryData<Quiz>(
        keys.quiz(quizId),
        (old) =>
          old && {
            ...old,
            answered: old.answered + 1,
            score: r.score,
            completed_at: r.completed
              ? new Date().toISOString()
              : old.completed_at,
            questions: old.questions.map((q) =>
              q.index === question.index
                ? {
                    ...q,
                    result: {
                      selected: Number(selected),
                      correct_index: r.correct_index,
                      correct: r.correct,
                      explanation: r.explanation,
                    },
                  }
                : q,
            ),
          },
      );
      qc.invalidateQueries({ queryKey: keys.quizzes });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (selected !== "" && !result) answer.mutate();
  };

  const current = result ? String(result.selected) : selected;

  return (
    <Card>
      <form onSubmit={submit}>
        <CardHeader>
          <p className="text-sm text-muted-foreground" id="q-count">
            Pregunta {question.index + 1} de {total}
          </p>
          <div id="q-text">
            <Markdown className="text-base font-medium">
              {question.question}
            </Markdown>
          </div>
        </CardHeader>
        <CardContent className="mt-4">
          <RadioGroup
            value={current}
            onValueChange={setSelected}
            disabled={!!result || answer.isPending}
            aria-labelledby="q-text"
            className="gap-2.5"
          >
            {question.options.map((option, i) => {
              const isCorrect = result?.correct_index === i;
              const isWrongPick =
                result && result.selected === i && !result.correct;
              return (
                <Label
                  key={i}
                  htmlFor={`opt-${i}`}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 font-normal transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                    !result && "hover:bg-accent/60",
                    !result &&
                      current === String(i) &&
                      "border-primary bg-accent",
                    isCorrect && "border-success/60 bg-success/10",
                    isWrongPick && "border-destructive/60 bg-destructive/10",
                    result && "cursor-default",
                  )}
                >
                  <RadioGroupItem
                    value={String(i)}
                    id={`opt-${i}`}
                    className="mt-1.5"
                  />
                  <div className="min-w-0 flex-1">
                    <Markdown className="[&_p]:my-0">{option}</Markdown>
                  </div>
                  {isCorrect && (
                    <>
                      <CheckIcon
                        className="mt-1 size-4 shrink-0 text-success"
                        aria-hidden
                      />
                      <span className="sr-only">Respuesta correcta</span>
                    </>
                  )}
                  {isWrongPick && (
                    <>
                      <XIcon
                        className="mt-1 size-4 shrink-0 text-destructive"
                        aria-hidden
                      />
                      <span className="sr-only">Tu respuesta, incorrecta</span>
                    </>
                  )}
                </Label>
              );
            })}
          </RadioGroup>

          {result && (
            <div
              role="status"
              className={cn(
                "mt-4 rounded-lg border-l-4 p-4",
                result.correct
                  ? "border-success bg-success/10"
                  : "border-destructive bg-destructive/10",
              )}
            >
              <p className="font-medium">
                {result.correct ? "¡Correcto!" : "No es esa."}
              </p>
              {result.explanation && (
                <Markdown className="mt-1 text-sm text-muted-foreground">
                  {result.explanation}
                </Markdown>
              )}
            </div>
          )}
          {answer.isError && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {answer.error.message}
            </p>
          )}
        </CardContent>
        <CardFooter className="mt-6 justify-end">
          {result ? (
            <Button type="button" onClick={onNext} autoFocus>
              {isLast ? "Ver resultados" : "Siguiente"} <ArrowRightIcon />
            </Button>
          ) : (
            <Button
              type="submit"
              disabled={selected === "" || answer.isPending}
            >
              {answer.isPending && <Spinner />} Comprobar
            </Button>
          )}
        </CardFooter>
      </form>
    </Card>
  );
}

function Results({ quiz }: { quiz: Quiz }) {
  const navigate = useNavigate();
  const create = useCreateQuiz();
  const score = quiz.score ?? 0;
  const pct = percent(score, quiz.total);
  const verdict =
    pct >= 80
      ? "¡Muy bien! Dominas este material."
      : pct >= 50
        ? "Vas por buen camino. Repasa las que fallaste."
        : "Conviene repasar este tema. El tutor puede ayudarte.";

  const askTutor = (q: QuizQuestion) =>
    navigate("/", {
      state: {
        draft: `No entiendo esta pregunta de un quiz y fallé: "${q.question}". ¿Me ayudas a razonarla?`,
      },
    });

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
          <p className="text-sm text-muted-foreground">
            {quiz.topic_name} · {DIFFICULTY_LABEL[quiz.difficulty]}
          </p>
          <p className="text-5xl font-semibold tabular-nums tracking-tight">
            {score}
            <span className="text-muted-foreground">/{quiz.total}</span>
          </p>
          <Progress
            value={pct}
            className="max-w-xs"
            aria-label={`Puntaje ${pct}%`}
          />
          <p className="font-medium">{verdict}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <Button
              variant="outline"
              disabled={create.isPending}
              onClick={() =>
                create.mutate({
                  topicId: quiz.topic_id,
                  count: Math.min(10, Math.max(3, quiz.total)),
                  difficulty: quiz.difficulty,
                })
              }
            >
              {create.isPending ? <Spinner /> : <RotateCcwIcon />} Otro quiz
              igual
            </Button>
            <Button asChild>
              <Link to="/quiz">Volver a quizzes</Link>
            </Button>
          </div>
          {create.isError && (
            <p role="alert" className="text-sm text-destructive">
              {create.error.message}
            </p>
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="review-title" className="space-y-3">
        <h2 id="review-title" className="text-lg font-semibold">
          Revisión
        </h2>
        <ol className="space-y-3">
          {quiz.questions.map((q) => (
            <li key={q.index}>
              <Card className="gap-3 py-4">
                <CardContent className="space-y-3">
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white",
                        q.result?.correct ? "bg-success" : "bg-destructive",
                      )}
                    >
                      {q.result?.correct ? (
                        <CheckIcon className="size-3" />
                      ) : (
                        <XIcon className="size-3" />
                      )}
                      <span className="sr-only">
                        {q.result?.correct ? "Correcta" : "Incorrecta"}
                      </span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <Markdown className="font-medium">{q.question}</Markdown>
                    </div>
                  </div>
                  {q.result && (
                    <div className="space-y-1 pl-8 text-sm">
                      {!q.result.correct && (
                        <div className="flex gap-2">
                          <span className="shrink-0 text-muted-foreground">
                            Tu respuesta:
                          </span>
                          <Markdown className="[&_p]:my-0 text-sm">
                            {q.options[q.result.selected]}
                          </Markdown>
                        </div>
                      )}
                      <div className="flex gap-2">
                        <span className="shrink-0 text-muted-foreground">
                          Correcta:
                        </span>
                        <Markdown className="[&_p]:my-0 text-sm">
                          {q.options[q.result.correct_index]}
                        </Markdown>
                      </div>
                      {q.result.explanation && (
                        <Markdown className="pt-1 text-sm text-muted-foreground">
                          {q.result.explanation}
                        </Markdown>
                      )}
                      {!q.result.correct && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-2"
                          onClick={() => askTutor(q)}
                        >
                          <MessageCircleQuestionIcon /> Preguntar al tutor
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export default function QuizSession() {
  const id = Number(useParams().quizId);
  const valid = Number.isInteger(id) && id > 0;
  const quiz = useQuery({
    queryKey: keys.quiz(id),
    queryFn: () => api.quiz(id),
    enabled: valid,
    staleTime: Infinity,
  });

  const [index, setIndex] = useState<number | null>(null);
  const [showResults, setShowResults] = useState(false);
  const completedOnLoad = useRef<boolean | null>(null);

  if (quiz.data && completedOnLoad.current === null) {
    completedOnLoad.current = quiz.data.completed_at !== null;
  }

  // Sincronizar el índice inicial solo una vez cuando carguen los datos
  useEffect(() => {
    if (quiz.data && index === null) {
      const firstPending = quiz.data.questions.findIndex((x) => !x.result);
      setIndex(firstPending === -1 ? quiz.data.total - 1 : firstPending);
    }
  }, [quiz.data, index]);

  const notFound =
    !valid || (quiz.error instanceof ApiError && quiz.error.status === 404);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl space-y-5 px-4 py-8">
        {notFound && (
          <div role="alert" className="py-16 text-center">
            <p className="font-medium">Este quiz no existe o fue eliminado.</p>
            <Button asChild className="mt-4">
              <Link to="/quiz">Ir a quizzes</Link>
            </Button>
          </div>
        )}
        {quiz.isPending && valid && (
          <div className="space-y-4">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-64 w-full" />
          </div>
        )}
        {quiz.isError && !notFound && (
          <div role="alert" className="py-16 text-center">
            <p className="font-medium">No se pudo cargar el quiz.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {quiz.error.message}
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => quiz.refetch()}
            >
              Reintentar
            </Button>
          </div>
        )}

        {quiz.data &&
          index !== null &&
          (() => {
            const q = quiz.data;
            const currentQuestion = q.questions[index];

            if (showResults || completedOnLoad.current) {
              return <Results quiz={q} />;
            }

            return (
              <>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{q.topic_name}</Badge>
                    <Badge variant="outline">
                      {DIFFICULTY_LABEL[q.difficulty]}
                    </Badge>
                  </div>
                  <Progress
                    value={percent(q.answered, q.total)}
                    aria-label={`${q.answered} de ${q.total} respondidas`}
                  />
                </div>

                <QuestionCard
                  key={index}
                  quizId={q.id}
                  question={currentQuestion}
                  total={q.total}
                  isLast={index === q.total - 1}
                  onNext={() => {
                    if (index === q.total - 1) {
                      setShowResults(true);
                    } else {
                      setIndex((prev) => (prev !== null ? prev + 1 : 0));
                    }
                  }}
                />
              </>
            );
          })()}
      </div>
    </div>
  );
}
