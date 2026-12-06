import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PencilIcon, PinIcon, PinOffIcon, Trash2Icon } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { useMatch, useNavigate } from "react-router-dom";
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
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { keys } from "@/lib/queries";
import type { ChatSession } from "@/lib/types";

export interface SessionActions {
  togglePin: (s: ChatSession) => void;
  openRename: (s: ChatSession) => void;
  openDelete: (s: ChatSession) => void;
  dialogs: ReactNode;
}

export function useSessionActions(): SessionActions {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const activeId = useMatch("/c/:sessionId")?.params.sessionId;
  const [toRename, setToRename] = useState<ChatSession | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [toDelete, setToDelete] = useState<ChatSession | null>(null);

  const patch = useMutation({
    mutationFn: ({
      id,
      ...p
    }: {
      id: number;
      title?: string;
      pinned?: boolean;
    }) => api.updateSession(id, p),
    // Actualización optimista: la lista responde al instante y se revierte si el servidor falla.
    onMutate: async ({ id, ...p }) => {
      await qc.cancelQueries({ queryKey: keys.sessions });
      const prev = qc.getQueryData<ChatSession[]>(keys.sessions);
      qc.setQueryData<ChatSession[]>(keys.sessions, (old) =>
        old?.map((s) => (s.id === id ? { ...s, ...p } : s)),
      );
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(keys.sessions, ctx?.prev);
      toast.error(e.message);
    },
    onSuccess: (_r, v) => {
      if (v.pinned !== undefined)
        toast.success(
          v.pinned ? "Conversación fijada" : "Conversación desfijada",
        );
      if (v.title !== undefined) toast.success("Conversación renombrada");
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.sessions }),
  });

  const remove = useMutation({
    mutationFn: (id: number) => api.deleteSession(id),
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: keys.messages(id) });
      qc.invalidateQueries({ queryKey: keys.sessions });
      toast.success("Conversación eliminada");
      if (String(id) === activeId) navigate("/");
    },
    onError: (e) => toast.error(e.message),
    onSettled: () => setToDelete(null),
  });

  const submitRename = (e: FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (toRename && title && title !== toRename.title)
      patch.mutate({ id: toRename.id, title });
    setToRename(null);
  };

  const dialogs = (
    <>
      <Dialog open={!!toRename} onOpenChange={(o) => !o && setToRename(null)}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={submitRename} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Renombrar conversación</DialogTitle>
              <DialogDescription>
                Elige un nombre que te ayude a encontrarla después.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="rename-title">Título</Label>
              <Input
                id="rename-title"
                autoFocus
                maxLength={120}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                onFocus={(e) => e.currentTarget.select()}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setToRename(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={!newTitle.trim()}>
                Guardar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && !remove.isPending && setToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar esta conversación?</AlertDialogTitle>
            <AlertDialogDescription>
              Se borrará “{toDelete?.title}” con todos sus mensajes. No se puede
              deshacer.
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
    </>
  );

  return {
    togglePin: (s) => patch.mutate({ id: s.id, pinned: !s.pinned }),
    openRename: (s) => {
      setNewTitle(s.title);
      setToRename(s);
    },
    openDelete: setToDelete,
    dialogs,
  };
}

/** Ítems del menú de una conversación; se usan dentro de cualquier DropdownMenuContent. */
export function SessionMenuItems({
  session,
  actions,
}: {
  session: ChatSession;
  actions: SessionActions;
}) {
  return (
    <>
      <DropdownMenuItem onSelect={() => actions.togglePin(session)}>
        {session.pinned ? <PinOffIcon /> : <PinIcon />}{" "}
        {session.pinned ? "Desfijar" : "Fijar"}
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => actions.openRename(session)}>
        <PencilIcon /> Renombrar
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem
        variant="destructive"
        onSelect={() => actions.openDelete(session)}
      >
        <Trash2Icon /> Eliminar
      </DropdownMenuItem>
    </>
  );
}
