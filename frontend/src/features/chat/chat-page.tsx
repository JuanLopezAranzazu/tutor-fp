import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ApiError, api } from "@/lib/api";
import { keys, useMessages, useTopics } from "@/lib/queries";
import type { ChatMessage } from "@/lib/types";
import { Composer } from "./composer";
import { EmptyState } from "./empty-state";
import {
  AssistantMessage,
  MessagesSkeleton,
  ThinkingMessage,
  UserMessage,
} from "./messages";

const TOPIC_KEY = "tutorfp.topic";

function readTopic(): number | null {
  try {
    const v = localStorage.getItem(TOPIC_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

export default function ChatPage() {
  const params = useParams();
  const parsed = params.sessionId ? Number(params.sessionId) : null;
  const sessionId = parsed !== null && Number.isInteger(parsed) ? parsed : null;
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();

  const messages = useMessages(sessionId);
  const topics = useTopics();
  const [storedTopic, setStoredTopic] = useState<number | null>(readTopic);
  const topicId = topics.data?.some((t) => t.id === storedTopic)
    ? storedTopic
    : null;

  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef(sessionId);
  sessionRef.current = sessionId;

  const send = useMutation({
    mutationFn: (v: { message: string; sessionId: number | null }) =>
      api.chat(v.message, v.sessionId, topicId),
    onSuccess: (res, v) => {
      const now = new Date().toISOString();
      const stamp = Date.now();
      qc.setQueryData<ChatMessage[]>(keys.messages(res.session_id), (old) => [
        ...(old ?? []),
        {
          id: `u-${stamp}`,
          sender: "user",
          content: v.message,
          created_at: now,
        },
        {
          id: `a-${stamp}`,
          sender: "assistant",
          content: res.reply,
          created_at: now,
          sources: res.sources,
        },
      ]);
      qc.invalidateQueries({ queryKey: keys.sessions });
      // Solo saltamos a la conversación nueva si la persona sigue en el chat vacío.
      if (v.sessionId === null && sessionRef.current === null)
        navigate(`/c/${res.session_id}`);
    },
    onError: (err, v) => {
      toast.error(err.message);
      setDraft((d) => d || v.message); // devolvemos el texto al cuadro para que no se pierda
    },
  });

  const pendingHere = send.isPending && send.variables?.sessionId === sessionId;
  const list = messages.data ?? [];

  // Al cambiar de conversación: salto directo al final; con mensajes nuevos: desplazamiento suave.
  const firstScroll = useRef(true);
  useEffect(() => {
    firstScroll.current = true;
  }, [sessionId]);
  useEffect(() => {
    if (messages.isPending && sessionId !== null) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    bottomRef.current?.scrollIntoView({
      block: "end",
      behavior: firstScroll.current || reduce ? "auto" : "smooth",
    });
    firstScroll.current = false;
  }, [list.length, pendingHere, messages.isPending, sessionId]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [sessionId]);

  // Otras pantallas (p. ej. el quiz) pueden abrir el chat con un mensaje ya escrito.
  useEffect(() => {
    const incoming = (location.state as { draft?: string } | null)?.draft;
    if (!incoming) return;
    setDraft(incoming);
    navigate(location.pathname, { replace: true, state: null });
    inputRef.current?.focus();
  }, [location, navigate]);

  const submit = () => {
    const message = draft.trim();
    if (!message) return;
    setDraft("");
    send.mutate({ message, sessionId });
  };

  const pickTopic = (id: number | null) => {
    setStoredTopic(id);
    try {
      if (id === null) localStorage.removeItem(TOPIC_KEY);
      else localStorage.setItem(TOPIC_KEY, String(id));
    } catch {
      /* noop */
    }
  };

  const notFound =
    messages.error instanceof ApiError && messages.error.status === 404;
  const showEmpty = sessionId === null && !pendingHere;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1">
        <ScrollArea className="h-full [&>[data-slot=scroll-area-viewport]>div]:block!">
          {showEmpty ? (
            <EmptyState
              onPick={(t) => {
                setDraft(t);
                inputRef.current?.focus();
              }}
            />
          ) : (
            <div
              role="log"
              aria-live="polite"
              aria-label="Conversación con el tutor"
              className="mx-auto w-full max-w-3xl space-y-8 px-4 py-8"
            >
              {sessionId !== null && messages.isPending && <MessagesSkeleton />}

              {notFound && (
                <div role="alert" className="py-16 text-center">
                  <p className="font-medium">
                    Esta conversación no existe o ya fue eliminada.
                  </p>
                  <Button asChild className="mt-4">
                    <Link to="/">Empezar una nueva</Link>
                  </Button>
                </div>
              )}

              {messages.isError && !notFound && (
                <div role="alert" className="py-16 text-center">
                  <p className="font-medium">
                    No se pudo cargar la conversación.
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {messages.error.message}
                  </p>
                  <Button
                    variant="outline"
                    className="mt-4"
                    onClick={() => messages.refetch()}
                  >
                    Reintentar
                  </Button>
                </div>
              )}

              {list.map((m) =>
                m.sender === "user" ? (
                  <UserMessage key={m.id} content={m.content} />
                ) : (
                  <AssistantMessage key={m.id} message={m} />
                ),
              )}

              {pendingHere && send.variables && (
                <>
                  <UserMessage content={send.variables.message} />
                  <ThinkingMessage />
                </>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </ScrollArea>
      </div>

      <Composer
        value={draft}
        onChange={setDraft}
        onSubmit={submit}
        sending={send.isPending}
        disabled={sessionId !== null && !messages.isSuccess}
        topics={topics.data ?? []}
        topicId={topicId}
        onTopicChange={pickTopic}
        inputRef={inputRef}
      />
    </div>
  );
}
