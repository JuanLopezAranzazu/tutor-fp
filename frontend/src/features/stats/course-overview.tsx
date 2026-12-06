import {
  CheckCheckIcon,
  ClipboardCheckIcon,
  MessageSquareIcon,
  UserCheckIcon,
  UsersIcon,
  ZapIcon,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCourseStats } from "@/lib/queries";
import { cn } from "@/lib/utils";
import {
  formatDayLong,
  formatDayShort,
  number,
  pctTone,
  StatCard,
  StatsError,
  StatsSkeleton,
} from "./shared";

const config = {
  messages: { label: "Preguntas al tutor", color: "var(--primary)" },
  users: { label: "Estudiantes activos", color: "var(--highlight-bar)" },
} satisfies ChartConfig;

export function CourseOverview() {
  const stats = useCourseStats(true);

  if (stats.isPending) return <StatsSkeleton />;
  if (stats.isError)
    return (
      <StatsError
        message={stats.error.message}
        onRetry={() => stats.refetch()}
      />
    );

  const {
    users,
    usage,
    activity,
    quizzes,
    topics,
    top_sources: sources,
  } = stats.data;
  const maxCitations = Math.max(1, ...sources.map((s) => s.citations));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard
          label="Usuarios activos"
          value={`${users.active}`}
          icon={<UsersIcon />}
          hint={`${users.total} en total, ${users.new_30d} nuevos en 30 días`}
        />
        <StatCard
          label="Activos esta semana"
          value={number.format(usage.active_users_7d)}
          icon={<UserCheckIcon />}
          hint={
            users.active
              ? `${Math.round((usage.active_users_7d / users.active) * 100)}% de los usuarios activos`
              : undefined
          }
        />
        <StatCard
          label="Conversaciones"
          value={number.format(usage.conversations)}
          icon={<MessageSquareIcon />}
          hint={`${number.format(usage.questions)} preguntas, ${number.format(usage.questions_7d)} esta semana`}
        />
        <StatCard
          label="Quizzes completados"
          value={number.format(quizzes.completed)}
          icon={<ClipboardCheckIcon />}
          hint={
            quizzes.avg_pct === null
              ? "Sin puntajes aún"
              : `Promedio general ${quizzes.avg_pct}%`
          }
        />
        <StatCard
          label="Finalización de quizzes"
          value={
            quizzes.started
              ? `${Math.round((quizzes.completed / quizzes.started) * 100)}%`
              : "—"
          }
          icon={<CheckCheckIcon />}
          hint={`${number.format(quizzes.completed)} de ${number.format(quizzes.started)} iniciados`}
        />
        <StatCard
          label="Preguntas (30 días)"
          value={number.format(activity.reduce((n, d) => n + d.messages, 0))}
          icon={<ZapIcon />}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Uso del tutor</CardTitle>
          <CardDescription>Últimos 30 días, de todo el curso.</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer
            config={config}
            className="aspect-auto h-56 w-full"
            role="img"
            aria-label={`Preguntas al tutor y estudiantes activos por día en los últimos 30 días.`}
          >
            <AreaChart
              data={activity}
              accessibilityLayer
              margin={{ left: -20, right: 4 }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={24}
                tickFormatter={formatDayShort}
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                width={40}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(v) => formatDayLong(String(v))}
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              <Area
                dataKey="messages"
                type="monotone"
                fill="var(--color-messages)"
                fillOpacity={0.2}
                stroke="var(--color-messages)"
                strokeWidth={2}
              />
              <Area
                dataKey="users"
                type="monotone"
                fill="var(--color-users)"
                fillOpacity={0.2}
                stroke="var(--color-users)"
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Temas</CardTitle>
          <CardDescription>
            Material cargado y desempeño de los estudiantes en los quizzes. Los
            temas con menor promedio aparecen primero.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {topics.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no hay temas.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tema</TableHead>
                  <TableHead className="text-right">Docs</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">
                    Fragmentos
                  </TableHead>
                  <TableHead className="text-right">Intentos</TableHead>
                  <TableHead className="w-40">Promedio</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...topics]
                  .sort(
                    (a, b) =>
                      (a.avg_pct ?? 101) - (b.avg_pct ?? 101) ||
                      a.name.localeCompare(b.name, "es"),
                  )
                  .map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium">
                        {t.name}{" "}
                        {t.documents === 0 && (
                          <Badge variant="outline" className="ml-1.5">
                            Sin material
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {t.documents}
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums sm:table-cell">
                        {t.chunks}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {t.quiz_attempts}
                      </TableCell>
                      <TableCell>
                        {t.avg_pct === null ? (
                          <span className="text-sm text-muted-foreground">
                            Sin datos
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Progress
                              value={t.avg_pct}
                              aria-label={`Promedio en ${t.name}: ${t.avg_pct}%`}
                              className={cn(
                                "h-2",
                                t.avg_pct < 50 && "[&>div]:bg-destructive",
                                t.avg_pct >= 80 && "[&>div]:bg-success",
                              )}
                            />
                            <span
                              className={cn(
                                "w-10 text-right text-sm font-medium tabular-nums",
                                pctTone(t.avg_pct),
                              )}
                            >
                              {t.avg_pct}%
                            </span>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Material más consultado</CardTitle>
          <CardDescription>
            Documentos más citados en las respuestas del tutor, últimos 30 días.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sources.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aún no hay respuestas con fuentes en este periodo.
            </p>
          ) : (
            <ol className="space-y-3">
              {sources.map((s) => (
                <li key={s.title} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate font-medium">{s.title}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {number.format(s.citations)}{" "}
                      {s.citations === 1 ? "cita" : "citas"}
                    </span>
                  </div>
                  <Progress
                    value={(s.citations / maxCitations) * 100}
                    aria-hidden
                    className="h-1.5"
                  />
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
