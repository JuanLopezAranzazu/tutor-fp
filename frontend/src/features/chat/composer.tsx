import { ArrowUpIcon } from "lucide-react";
import type { KeyboardEvent, RefObject } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { Topic } from "@/lib/types";

export const MAX_MESSAGE = 4000;

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  sending: boolean;
  disabled?: boolean;
  topics: Topic[];
  topicId: number | null;
  onTopicChange: (id: number | null) => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
}

export function Composer({
  value,
  onChange,
  onSubmit,
  sending,
  disabled,
  topics,
  topicId,
  onTopicChange,
  inputRef,
}: Props) {
  const canSend = value.trim().length > 0 && !sending && !disabled;

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (canSend) onSubmit();
    }
  };

  return (
    <div className="shrink-0 bg-gradient-to-t from-background from-70% to-transparent px-4 pt-2 pb-4">
      <form
        className="mx-auto w-full max-w-3xl rounded-2xl border bg-card shadow-xs focus-within:ring-[3px] focus-within:ring-ring/40"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSend) onSubmit();
        }}
      >
        <label htmlFor="chat-input" className="sr-only">
          Escribe tu mensaje para el tutor
        </label>
        <Textarea
          id="chat-input"
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          maxLength={MAX_MESSAGE}
          rows={1}
          placeholder="Cuéntale al tutor dónde estás atascado…"
          className="max-h-48 min-h-14 resize-none border-0 bg-transparent px-4 pt-3.5 shadow-none focus-visible:ring-0 dark:bg-transparent"
        />
        <div className="flex justify-between items-center gap-2 px-2.5 pb-2.5">
          <Select
            value={topicId === null ? "all" : String(topicId)}
            onValueChange={(v) => onTopicChange(v === "all" ? null : Number(v))}
          >
            <SelectTrigger
              size="sm"
              className="w-auto max-w-[55%] border-0 bg-transparent text-muted-foreground shadow-none hover:bg-accent"
              aria-label="Filtrar por tema"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los temas</SelectItem>
              {topics.map((t) => (
                <SelectItem key={t.id} value={String(t.id)}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="ml-auto hidden text-xs text-muted-foreground sm:inline">
            {value.length > MAX_MESSAGE - 500
              ? `${value.length}/${MAX_MESSAGE}`
              : "Intro envía, Mayús+Intro salta de línea"}
          </span>
          <Button
            type="submit"
            size="icon"
            className="size-8 rounded-full"
            disabled={!canSend}
            aria-label="Enviar mensaje"
          >
            {sending ? <Spinner /> : <ArrowUpIcon className="size-4" />}
          </Button>
        </div>
      </form>
      <p className="mx-auto mt-2 max-w-3xl text-center text-xs text-muted-foreground">
        El tutor te guía paso a paso y no entrega la solución completa. Puede
        equivocarse: contrasta con tu material.
      </p>
    </div>
  );
}
