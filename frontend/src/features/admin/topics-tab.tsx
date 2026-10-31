import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useState, type FormEvent } from "react";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/lib/api";
import { keys, useTopics } from "@/lib/queries";
import type { Topic } from "@/lib/types";

/** Crea (topic = null) o edita un tema. Se monta solo mientras está abierto. */
function TopicFormDialog({
  topic,
  onClose,
}: {
  topic: Topic | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState(topic?.name ?? "");
  const [description, setDescription] = useState(topic?.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const editing = topic !== null;

  const save = useMutation({
    mutationFn: () =>
      editing
        ? api.updateTopic(topic.id, {
            name: name.trim(),
            description: description.trim(),
          })
        : api.createTopic(name.trim(), description.trim()),
    onSuccess: (t) => {
      qc.invalidateQueries({ queryKey: keys.topics });
      if (editing) qc.invalidateQueries({ queryKey: keys.documents }); // los documentos muestran el nombre del tema
      toast.success(
        editing ? `Tema “${t.name}” actualizado` : `Tema “${t.name}” creado`,
      );
      onClose();
    },
    onError: (e) => setError(e.message),
  });

  const unchanged =
    editing &&
    name.trim() === topic.name &&
    description.trim() === (topic.description ?? "");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim() && !unchanged) save.mutate();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !save.isPending && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar tema" : "Nuevo tema"}</DialogTitle>
            <DialogDescription>
              Los temas agrupan el material y permiten filtrar las respuestas.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="topic-name">Nombre</Label>
            <Input
              id="topic-name"
              autoFocus
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={!!error}
              aria-describedby={error ? "topic-error" : undefined}
            />
            {error && (
              <p
                id="topic-error"
                role="alert"
                className="text-sm text-destructive"
              >
                {error}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="topic-desc">Descripción (opcional)</Label>
            <Textarea
              id="topic-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={save.isPending}
              onClick={onClose}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={!name.trim() || unchanged || save.isPending}
            >
              {save.isPending && <Spinner />}{" "}
              {editing ? "Guardar cambios" : "Crear tema"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TopicsTab() {
  const qc = useQueryClient();
  const topics = useTopics();
  const [toDelete, setToDelete] = useState<Topic | null>(null);
  const [form, setForm] = useState<{ topic: Topic | null } | null>(null);

  const remove = useMutation({
    mutationFn: (id: number) => api.deleteTopic(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.topics });
      toast.success("Tema eliminado");
    },
    onError: (e) => toast.error(e.message), // p. ej. 409: el tema aún tiene documentos
    onSettled: () => setToDelete(null),
  });

  return (
    <section className="space-y-4" aria-labelledby="topics-title">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 id="topics-title" className="text-lg font-semibold">
            Temas
          </h2>
          <p className="text-sm text-muted-foreground">
            Un tema solo se puede eliminar cuando no tiene documentos.
          </p>
        </div>
        <Button onClick={() => setForm({ topic: null })}>
          <PlusIcon /> Nuevo tema
        </Button>
      </div>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {topics.isPending &&
              Array.from({ length: 3 }, (_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={3}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {topics.isSuccess && topics.data.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={3}
                  className="py-10 text-center text-sm text-muted-foreground"
                >
                  Aún no hay temas. Crea uno para poder subir documentos.
                </TableCell>
              </TableRow>
            )}
            {topics.data?.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="font-medium">{t.name}</TableCell>
                <TableCell className="max-w-md truncate text-muted-foreground">
                  {t.description || "—"}
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label={`Acciones para ${t.name}`}
                      >
                        <MoreHorizontalIcon className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setForm({ topic: t })}>
                        <PencilIcon /> Editar
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => setToDelete(t)}
                      >
                        <Trash2Icon /> Eliminar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {form && (
        <TopicFormDialog topic={form.topic} onClose={() => setForm(null)} />
      )}

      <AlertDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && !remove.isPending && setToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              ¿Eliminar el tema “{toDelete?.name}”?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Si tiene documentos, el servidor no lo permitirá: elimínalos
              primero.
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
    </section>
  );
}
