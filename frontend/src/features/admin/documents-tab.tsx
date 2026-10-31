import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  FileUpIcon,
  MoreHorizontalIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { Input } from "@/components/ui/input";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/lib/api";
import { keys, useDocuments, useTopics } from "@/lib/queries";
import type { DocumentRow } from "@/lib/types";

const MAX_BYTES = 4 * 1024 * 1024;
const EXTS = ["pdf", "md", "txt"];

function UploadDialog() {
  const qc = useQueryClient();
  const topics = useTopics();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [topicId, setTopicId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const reset = () => {
    setTitle("");
    setTopicId("");
    setFile(null);
    setFileError(null);
    setProgress(0);
  };

  const upload = useMutation({
    mutationFn: () =>
      api.uploadDocument(
        { file: file!, title: title.trim(), topicId: Number(topicId) },
        setProgress,
      ),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: keys.documents });
      toast.success(`Documento procesado: ${r.chunks} fragmentos`);
      setOpen(false);
      reset();
    },
    onError: (e) => toast.error(e.message),
  });

  const pick = (f: File | undefined) => {
    if (!f) return;
    const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
    if (!EXTS.includes(ext))
      return setFileError("Solo se aceptan archivos PDF, MD o TXT.");
    if (f.size > MAX_BYTES) return setFileError("El archivo supera los 4 MB.");
    setFileError(null);
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (file && title.trim() && topicId) upload.mutate();
  };

  const processing = upload.isPending && progress >= 100;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!upload.isPending) {
          setOpen(o);
          if (!o) reset();
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <FileUpIcon /> Subir documento
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Subir documento</DialogTitle>
            <DialogDescription>
              El tutor usará este material para responder. PDF, MD o TXT de
              hasta 4 MB.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="doc-file">Archivo</Label>
            <Input
              id="doc-file"
              ref={fileRef}
              type="file"
              accept=".pdf,.md,.txt"
              onChange={(e) => pick(e.target.files?.[0])}
              aria-invalid={!!fileError}
              aria-describedby={fileError ? "doc-file-error" : undefined}
              disabled={upload.isPending}
            />
            {fileError && (
              <p
                id="doc-file-error"
                role="alert"
                className="text-sm text-destructive"
              >
                {fileError}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="doc-title">Título</Label>
            <Input
              id="doc-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={upload.isPending}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="doc-topic">Tema</Label>
            <Select
              value={topicId}
              onValueChange={setTopicId}
              disabled={upload.isPending}
            >
              <SelectTrigger id="doc-topic" className="w-full">
                <SelectValue placeholder="Elige un tema" />
              </SelectTrigger>
              <SelectContent>
                {topics.data?.map((t) => (
                  <SelectItem key={t.id} value={String(t.id)}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {topics.data?.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Primero crea un tema en la pestaña Temas.
              </p>
            )}
          </div>

          {upload.isPending && (
            <div className="space-y-1.5" role="status">
              <Progress
                value={processing ? undefined : progress}
                className={processing ? "animate-pulse" : undefined}
              />
              <p className="text-sm text-muted-foreground">
                {processing
                  ? "Procesando el texto y generando fragmentos. Puede tardar un poco…"
                  : `Subiendo… ${progress}%`}
              </p>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={upload.isPending}
              onClick={() => setOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={!file || !title.trim() || !topicId || upload.isPending}
            >
              Subir
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditDocumentDialog({
  doc,
  onClose,
}: {
  doc: DocumentRow;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const topics = useTopics();
  const [title, setTitle] = useState(doc.title);
  const [topicId, setTopicId] = useState(String(doc.topic_id));

  const save = useMutation({
    mutationFn: () => {
      const patch: { title?: string; topicId?: number } = {};
      if (title.trim() !== doc.title) patch.title = title.trim();
      if (Number(topicId) !== doc.topic_id) patch.topicId = Number(topicId);
      return api.updateDocument(doc.id, patch);
    },
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: keys.documents });
      toast.success(`Documento “${d.title}” actualizado`);
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  const moving = Number(topicId) !== doc.topic_id;
  const unchanged = title.trim() === doc.title && !moving;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (title.trim() && !unchanged) save.mutate();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !save.isPending && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Editar documento</DialogTitle>
            <DialogDescription>
              Cambia el título o el tema. El contenido del archivo no se
              modifica.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="edit-doc-title">Título</Label>
            <Input
              id="edit-doc-title"
              autoFocus
              maxLength={300}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-doc-topic">Tema</Label>
            <Select value={topicId} onValueChange={setTopicId}>
              <SelectTrigger id="edit-doc-topic" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {topics.data?.map((t) => (
                  <SelectItem key={t.id} value={String(t.id)}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {moving && (
              <p className="text-sm text-muted-foreground">
                Sus {doc.chunks} fragmentos pasarán al nuevo tema y el tutor los
                usará al filtrar por él.
              </p>
            )}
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
              disabled={!title.trim() || unchanged || save.isPending}
            >
              {save.isPending && <Spinner />} Guardar cambios
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DocumentsTab() {
  const qc = useQueryClient();
  const docs = useDocuments();
  const [toDelete, setToDelete] = useState<DocumentRow | null>(null);
  const [editing, setEditing] = useState<DocumentRow | null>(null);

  const remove = useMutation({
    mutationFn: (id: number) => api.deleteDocument(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.documents });
      toast.success("Documento eliminado");
    },
    onError: (e) => toast.error(e.message),
    onSettled: () => setToDelete(null),
  });

  return (
    <section className="space-y-4" aria-labelledby="docs-title">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 id="docs-title" className="text-lg font-semibold">
            Material del curso
          </h2>
          <p className="text-sm text-muted-foreground">
            Documentos que el tutor consulta al responder.
          </p>
        </div>
        <UploadDialog />
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Título</TableHead>
              <TableHead>Tema</TableHead>
              <TableHead className="text-right">Fragmentos</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {docs.isPending &&
              Array.from({ length: 3 }, (_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={4}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {docs.isError && (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  No se pudieron cargar los documentos.{" "}
                  <button
                    className="font-medium text-primary underline underline-offset-4"
                    onClick={() => docs.refetch()}
                  >
                    Reintentar
                  </button>
                </TableCell>
              </TableRow>
            )}
            {docs.isSuccess && docs.data.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="py-10 text-center text-sm text-muted-foreground"
                >
                  Aún no hay documentos. Sube el primero para que el tutor pueda
                  usarlo.
                </TableCell>
              </TableRow>
            )}
            {docs.data?.map((d) => (
              <TableRow key={d.id}>
                <TableCell className="font-medium">{d.title}</TableCell>
                <TableCell>
                  <Badge variant="secondary">{d.topic_name}</Badge>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {d.chunks}
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label={`Acciones para ${d.title}`}
                      >
                        <MoreHorizontalIcon className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setEditing(d)}>
                        <PencilIcon /> Editar
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => setToDelete(d)}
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

      {editing && (
        <EditDocumentDialog doc={editing} onClose={() => setEditing(null)} />
      )}

      <AlertDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && !remove.isPending && setToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este documento?</AlertDialogTitle>
            <AlertDialogDescription>
              “{toDelete?.title}” y sus fragmentos dejarán de usarse en las
              respuestas del tutor.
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
