import {
  ClipboardCheckIcon,
  FlameIcon,
  MessageSquareIcon,
  PercentIcon,
  SendIcon,
  TargetIcon,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { useMyStats } from "@/lib/queries";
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

const activityConfig = {
  messages: { label: "Preguntas al tutor", color: "var(--primary)" },
  quizzes: { label: "Quizzes completados", color: "var(--highlight-bar)" },
} satisfies ChartConfig;

const trendConfig = {
  pct: { label: "Puntaje (%)", color: "var(--primary)" },
} satisfies ChartConfig;

export function MyProgress() {
  const stats = useMyStats();
  const navigate = useNavigate();

  if (stats.isPending) return <StatsSkeleton />;
  if (stats.isError)
    return (
      <StatsError
        message={stats.error.message}
        onRetry={() => stats.refetch()}
      />
    );

  const {
    totals: t,
    activity,
    quiz_by_topic: byTopic,
    quiz_trend: trend,
  } = stats.data;
  const empty = t.questions === 0 && t.quizzes_completed === 0;

  if (empty)
    return (
      <div className="rounded-lg border border-dashed p-10 text-center">
        <p className="font-medium">Aún no hay actividad para mostrar.</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Haz una pregunta al tutor o resuelve un quiz y aquí verás tu progreso.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Button asChild>
            <Link to="/">Hablar con el tutor</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/quiz">Hacer un quiz</Link>
          </Button>
        </div>
      </div>
    );

  const concrete = byTopic.filter((x) => x.topic_id !== null);
  const best = concrete.length ? concrete[concrete.length - 1] : null;
  const weakest =
    concrete.length > 0 && concrete[0].avg_pct < 60 ? concrete[0] : null;
  const trendData = trend;
  const trendTick = (id: number) => {
    const i = trendData.findIndex((q) => q.id === id);
    return i === 0 || trendData[i].day !== trendData[i - 1].day
      ? formatDayShort(trendData[i].day)
      : "";
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard
          label="Conversaciones"
          value={number.format(t.conversations)}
          icon={<MessageSquareIcon />}
        />
        <StatCard
          label="Preguntas al tutor"
          value={number.format(t.questions)}
          icon={<SendIcon />}
          hint={`${number.format(activity.reduce((n, d) => n + d.messages, 0))} en los últimos 30 días`}
        />
        <StatCard
          label="Promedio en quizzes"
          value={
            t.avg_quiz_pct === null ? (
              "—"
            ) : (
              <span className={pctTone(t.avg_quiz_pct)}>{t.avg_quiz_pct}%</span>
            )
          }
          icon={<PercentIcon />}
          hint="Sobre tus quizzes completados"
        />
        <StatCard
          label="Racha"
          value={`${t.streak} ${t.streak === 1 ? "día" : "días"}`}
          icon={<FlameIcon />}
          hint={`Activo ${t.active_days} de los últimos 30 días`}
        />
        <StatCard
          label="Quizzes completados"
          value={number.format(t.quizzes_completed)}
          icon={<ClipboardCheckIcon />}
          hint={`${t.quizzes_started - t.quizzes_completed} en curso`}
        />
        <StatCard
          label="Mejor tema"
          value={best ? best.topic : "—"}
          icon={<TargetIcon />}
          hint={
            best
              ? `${best.avg_pct}% de promedio`
              : "Completa un quiz de un tema"
          }
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tu actividad</CardTitle>
          <CardDescription>Últimos 30 días.</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer
            config={activityConfig}
            className="aspect-auto h-56 w-full"
            role="img"
            aria-label={`Actividad diaria de los últimos 30 días: ${number.format(activity.reduce((n, d) => n + d.messages, 0))} preguntas y ${number.format(activity.reduce((n, d) => n + d.quizzes, 0))} quizzes.`}
          >
            <BarChart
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
              <Bar
                dataKey="messages"
                stackId="a"
                fill="var(--color-messages)"
                radius={[0, 0, 2, 2]}
              />
              <Bar
                dataKey="quizzes"
                stackId="a"
                fill="var(--color-quizzes)"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      {trendData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Evolución en quizzes</CardTitle>
            <CardDescription>
              Tus últimos {trendData.length} quizzes completados.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={trendConfig}
              className="aspect-auto h-52 w-full"
              role="img"
              aria-label={`Puntajes de tus últimos quizzes: ${trendData.map((q) => `${q.pct}%`).join(", ")}.`}
            >
              <LineChart
                data={trendData}
                accessibilityLayer
                margin={{ left: 5, right: 15, top: 15, bottom: 5 }}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="id"
                  interval={0}
                  tickFormatter={trendTick}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 20, 40, 60, 80, 100]}
                  tickFormatter={(value) => `${value}%`}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  allowDecimals={false}
                  tickMargin={8}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      labelFormatter={(_, p) => {
                        const q = p?.[0]?.payload as
                          | (typeof trendData)[number]
                          | undefined;
                        return q ? `${q.topic}, ${formatDayLong(q.day)}` : "";
                      }}
                    />
                  }
                />
                <Line
                  dataKey="pct"
                  type="monotone"
                  stroke="var(--color-pct)"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>
      )}

      {byTopic.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Rendimiento por tema</CardTitle>
            <CardDescription>
              Promedio de tus quizzes, del tema que más te cuesta al que mejor
              te va.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-4">
              {byTopic.map((x) => (
                <li key={x.topic} className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{x.topic}</span>
                    {weakest?.topic === x.topic && (
                      <Badge variant="destructive">Para repasar</Badge>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {x.attempts} {x.attempts === 1 ? "intento" : "intentos"},
                      mejor {x.best_pct}%
                    </span>
                    {x.topic_id !== null && x.avg_pct < 80 && (
                      <Button
                        variant="link"
                        size="sm"
                        className="ml-auto h-auto p-0"
                        onClick={() =>
                          navigate("/quiz", { state: { topicId: x.topic_id } })
                        }
                      >
                        Practicar este tema
                      </Button>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <Progress
                      value={x.avg_pct}
                      aria-label={`Promedio en ${x.topic}: ${x.avg_pct}%`}
                      className={cn(
                        "h-2",
                        x.avg_pct < 50 && "[&>div]:bg-destructive",
                        x.avg_pct >= 80 && "[&>div]:bg-success",
                      )}
                    />
                    <span
                      className={cn(
                        "w-10 text-right text-sm font-medium tabular-nums",
                        pctTone(x.avg_pct),
                      )}
                    >
                      {x.avg_pct}%
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
