import { CopyIcon, FileTextIcon } from "lucide-react";
import { useMemo } from "react";
import { BrandMark } from "@/components/brand";
import { copyText, Markdown } from "@/components/markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatDateTime } from "@/lib/dates";
import type { ChatMessage } from "@/lib/types";
import { splitQuestion } from "./split-question";

export function UserMessage({ content }: { content: string }) {
  return (
    <article aria-label="Tu mensaje" className="flex justify-end">
      <p className="max-w-[85%] rounded-2xl rounded-br-md bg-secondary px-4 py-2.5 text-[0.9375rem] leading-7 break-words whitespace-pre-wrap">
        {content}
      </p>
    </article>
  );
}

export function AssistantMessage({ message }: { message: ChatMessage }) {
  const { body, question } = useMemo(
    () => splitQuestion(message.content),
    [message.content],
  );

  return (
    <article aria-label="Respuesta del tutor" className="flex gap-3">
      <BrandMark className="mt-0.5 size-7 rounded-md text-sm" />
      <div className="min-w-0 flex-1 space-y-3">
        {body && <Markdown>{body}</Markdown>}

        {question && (
          <div
            role="note"
            className="border-l-4 border-highlight-bar bg-highlight px-4 py-3 text-highlight-foreground"
          >
            <span className="sr-only">Pregunta del tutor: </span>
            <Markdown className="font-medium [&_p]:my-0">{question}</Markdown>
          </div>
        )}

        <footer className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-1">
          {message.sources && message.sources.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Basado en</span>
              {message.sources.map((s) => (
                <Badge
                  key={s}
                  variant="outline"
                  className="max-w-56 gap-1 font-normal"
                >
                  <FileTextIcon className="size-3 shrink-0" />
                  <span className="truncate">{s}</span>
                </Badge>
              ))}
            </div>
          )}
          <div className="ml-auto flex items-center gap-1">
            <time
              dateTime={message.created_at}
              className="text-xs text-muted-foreground"
            >
              {formatDateTime(message.created_at)}
            </time>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label="Copiar respuesta"
                  onClick={() => copyText(message.content, "Respuesta copiada")}
                >
                  <CopyIcon className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Copiar respuesta</TooltipContent>
            </Tooltip>
          </div>
        </footer>
      </div>
    </article>
  );
}

export function ThinkingMessage() {
  return (
    <div className="flex gap-3" role="status">
      <BrandMark className="mt-0.5 size-7 rounded-md text-sm" />
      <div className="flex-1 space-y-2.5 pt-1">
        <p className="text-sm text-muted-foreground">
          Buscando en el material del curso…
        </p>
        <Skeleton className="h-3.5 w-11/12" />
        <Skeleton className="h-3.5 w-3/4" />
      </div>
    </div>
  );
}

export function MessagesSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Cargando mensajes">
      <div className="flex justify-end">
        <Skeleton className="h-10 w-2/3 rounded-2xl" />
      </div>
      <div className="flex gap-3">
        <Skeleton className="size-7 rounded-md" />
        <div className="flex-1 space-y-2.5">
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-5/6" />
          <Skeleton className="h-3.5 w-2/3" />
        </div>
      </div>
    </div>
  );
}
