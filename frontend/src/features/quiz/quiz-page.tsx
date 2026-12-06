import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ClipboardCheckIcon,
  MoreHorizontalIcon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/dates";
import { keys, useQuizzes, useTopics } from "@/lib/queries";
import { DIFFICULTY_LABEL, percent, useCreateQuiz } from "@/lib/quiz";
import type { Difficulty, QuizSummary } from "@/lib/types";

const ALL = "all";

function NewQuizCard() {
  const topics = useTopics();
  const create = useCreateQuiz();
  const preselected = (useLocation().state as { topicId?: number } | null)
    ?.topicId;
  const [topic, setTopic] = useState(preselected ? String(preselected) : ALL);
  const [count, setCount] = useState("5");
  const [difficulty, setDifficulty] = useState<Difficulty>("intermediate");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate({
      topicId: topic === ALL ? null : Number(topic),
      count: Number(count),
      difficulty,
    });
  };

  const noMaterial = topics.isSuccess && topics.data.length === 0;

  return (
    <Card>
      <form onSubmit={submit}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SparklesIcon className="size-5 text-primary" /> Nuevo quiz
          </CardTitle>
          <CardDescription>
            Las preguntas se generan a partir del material del curso. Recibes
            retroalimentación al responder cada una.
          </CardDescription>
        </CardHeader>
        <CardContent className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="space-y-2 sm:col-span-3">
            <Label htmlFor="quiz-topic">Tema</Label>
            <Select
              value={topic}
              onValueChange={setTopic}
              disabled={create.isPending}
            >
              <SelectTrigger id="quiz-topic" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Todos los temas</SelectItem>
                {topics.data?.map((t) => (
                  <SelectItem key={t.id} value={String(t.id)}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 sm:col-span-1">
            <Label htmlFor="quiz-count">Preguntas</Label>
            <Select
              value={count}
              onValueChange={setCount}
              disabled={create.isPending}
            >
              <SelectTrigger id="quiz-count" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["3", "5", "8", "10"].map((n) => (
                  <SelectItem key={n} value={n}>
                    {n} preguntas
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="quiz-difficulty">Dificultad</Label>
            <Select
              value={difficulty}
              onValueChange={(v) => setDifficulty(v as Difficulty)}
              disabled={create.isPending}
            >
              <SelectTrigger id="quiz-difficulty" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((d) => (
                  <SelectItem key={d} value={d}>
                    {DIFFICULTY_LABEL[d]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
        <CardFooter className="mt-6 flex-col items-stretch gap-3">
          {create.isPending && (
            <div role="status" className="space-y-2">
              <Progress className="animate-pulse" />
              <p className="text-sm text-muted-foreground">
                Redactando preguntas con el material del curso. Puede tardar
                unos segundos…
              </p>
            </div>
          )}
          {create.isError && (
            <p role="alert" className="text-sm text-destructive">
              {create.error.message}
            </p>
          )}
          {noMaterial && (
            <p className="text-sm text-muted-foreground">
              Aún no hay temas con material. Pide a tu docente que cargue
              contenido.
            </p>
          )}
          <Button
            type="submit"
            className="sm:self-end"
            disabled={create.isPending || noMaterial}
          >
            {create.isPending ? <Spinner /> : <ClipboardCheckIcon />} Generar
            quiz
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

function QuizRow({
  quiz,
  onDelete,
}: {
  quiz: QuizSummary;
  onDelete: () => void;
}) {
  const done = quiz.completed_at !== null;
  const pct = done
    ? percent(quiz.score ?? 0, quiz.total)
    : percent(quiz.answered, quiz.total);
  return (
    <li className="flex items-center gap-3 rounded-lg border p-3 transition-colors focus-within:bg-accent/50 hover:bg-accent/50">
      <Link
        to={`/quiz/${quiz.id}`}
        className="min-w-0 flex-1 space-y-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate font-medium">{quiz.topic_name}</span>
          <Badge variant="outline">{DIFFICULTY_LABEL[quiz.difficulty]}</Badge>
          {done ? (
            <Badge variant={pct >= 60 ? "default" : "secondary"}>
              {quiz.score}/{quiz.total}
            </Badge>
          ) : (
            <Badge variant="secondary">
              En curso: {quiz.answered}/{quiz.total}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-3">
          <Progress
            value={pct}
            className="h-1.5 max-w-48"
            aria-label={done ? `Puntaje ${pct}%` : `Progreso ${pct}%`}
          />
          <span className="text-xs text-muted-foreground">
            {formatDateTime(quiz.created_at)}
          </span>
        </div>
      </Link>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 shrink-0"
            aria-label={`Acciones del quiz de ${quiz.topic_name}`}
          >
            <MoreHorizontalIcon className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <Trash2Icon /> Eliminar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

export default function QuizPage() {
  const qc = useQueryClient();
  const quizzes = useQuizzes();
  const [toDelete, setToDelete] = useState<QuizSummary | null>(null);

  const remove = useMutation({
    mutationFn: (id: number) => api.deleteQuiz(id),
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: keys.quiz(id) });
      qc.invalidateQueries({ queryKey: keys.quizzes });
      toast.success("Quiz eliminado");
    },
    onError: (e) => toast.error(e.message),
    onSettled: () => setToDelete(null),
  });

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl space-y-8 px-4 py-8">
        <NewQuizCard />

        <section aria-labelledby="history-title" className="space-y-3">
          <h2 id="history-title" className="text-lg font-semibold">
            Mis quizzes
          </h2>
          {quizzes.isPending && (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-[4.25rem] w-full" />
              ))}
            </div>
          )}
          {quizzes.isError && (
            <p role="alert" className="text-sm text-muted-foreground">
              No se pudo cargar tu historial.{" "}
              <button
                className="font-medium text-primary underline underline-offset-4"
                onClick={() => quizzes.refetch()}
              >
                Reintentar
              </button>
            </p>
          )}
          {quizzes.isSuccess && quizzes.data.length === 0 && (
            <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
              Aún no has hecho ningún quiz. Genera el primero arriba.
            </p>
          )}
          {quizzes.isSuccess && quizzes.data.length > 0 && (
            <ul className="space-y-2">
              {quizzes.data.map((q) => (
                <QuizRow key={q.id} quiz={q} onDelete={() => setToDelete(q)} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <AlertDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && !remove.isPending && setToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este quiz?</AlertDialogTitle>
            <AlertDialogDescription>
              Se borrará el quiz de “{toDelete?.topic_name}” y su resultado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={remove.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (toDelete) remove.mutate(toDelete.id);
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
