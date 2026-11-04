import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

const dayShort = new Intl.DateTimeFormat("es", {
  day: "numeric",
  month: "short",
});
const dayLong = new Intl.DateTimeFormat("es", {
  weekday: "long",
  day: "numeric",
  month: "long",
});
export const number = new Intl.NumberFormat("es");

const parseDay = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const formatDayShort = (iso: string) => dayShort.format(parseDay(iso));
export const formatDayLong = (iso: string) => dayLong.format(parseDay(iso));

export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: ReactNode;
}) {
  return (
    <Card className="relative min-w-0 overflow-hidden gap-0 py-3 sm:py-4">
      <CardContent className="flex min-w-0 flex-col gap-2 px-3 sm:px-4">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <span className="truncate text-xs font-medium text-muted-foreground sm:text-sm">
            {label}
          </span>
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-[17px]"
          >
            {icon}
          </span>
        </div>
        <div className="min-w-0">
          <p className="break-words text-xl font-bold leading-tight tracking-tight tabular-nums sm:text-2xl">
            {value}
          </p>
        </div>
        {hint && (
          <div className="min-w-0 text-[11px] leading-relaxed text-muted-foreground sm:text-xs">
            {hint}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function StatsSkeleton() {
  return (
    <div
      className="space-y-4"
      aria-busy="true"
      aria-label="Cargando estadísticas"
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-[6.5rem]" />
        ))}
      </div>
      <Skeleton className="h-72 w-full" />
    </div>
  );
}

export function StatsError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="py-16 text-center">
      <p className="font-medium">No se pudieron cargar las estadísticas.</p>
      <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      <Button variant="outline" className="mt-4" onClick={onRetry}>
        Reintentar
      </Button>
    </div>
  );
}

/** Color semántico del promedio: verde alto, neutro medio, rojo bajo. Siempre acompañado de texto. */
export const pctTone = (pct: number) =>
  pct >= 80
    ? "text-success"
    : pct < 50
      ? "text-destructive"
      : "text-foreground";
