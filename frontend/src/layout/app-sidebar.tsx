import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ChevronsUpDownIcon,
  ClipboardCheckIcon,
  LogOutIcon,
  MessageSquareIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PinIcon,
  PinOffIcon,
  PlusIcon,
  ShieldIcon,
  Trash2Icon,
  UserIcon,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, NavLink, useMatch, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Brand } from "@/components/brand";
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { groupSessions } from "@/lib/dates";
import { displayName, initials as getInitials } from "@/lib/user";
import { keys, useSessions } from "@/lib/queries";
import type { ChatSession } from "@/lib/types";

export function AppSidebar() {
  const { user, role, logout } = useAuth();
  const { isMobile, setOpenMobile } = useSidebar();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const activeId = useMatch("/c/:sessionId")?.params.sessionId;
  const onQuiz = !!useMatch("/quiz/*");
  const sessions = useSessions();
  const [toDelete, setToDelete] = useState<ChatSession | null>(null);
  const [toRename, setToRename] = useState<ChatSession | null>(null);
  const [newTitle, setNewTitle] = useState("");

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

  const openRename = (s: ChatSession) => {
    setNewTitle(s.title);
    setToRename(s);
  };
  const submitRename = (e: FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (toRename && title && title !== toRename.title)
      patch.mutate({ id: toRename.id, title });
    setToRename(null);
  };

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

  const closeMobile = () => isMobile && setOpenMobile(false);
  const pinned = (sessions.data ?? []).filter((s) => s.pinned);
  const groups = [
    ...(pinned.length
      ? [{ label: "Fijadas", items: pinned, pinned: true }]
      : []),
    ...groupSessions(sessions.data ?? []).map((g) => ({ ...g, pinned: false })),
  ];
  const initials = getInitials(user);

  return (
    <>
      <Sidebar>
        <SidebarHeader className="gap-3 p-3">
          <Link
            to="/"
            onClick={closeMobile}
            className="rounded-md px-1 py-1 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            <Brand />
          </Link>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                variant="outline"
                className="h-9 justify-center font-medium"
              >
                <Link to="/" onClick={closeMobile}>
                  <PlusIcon /> Nueva conversación
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={onQuiz} tooltip="Quiz">
                <Link to="/quiz" onClick={closeMobile}>
                  <ClipboardCheckIcon /> Quiz
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          {sessions.isPending && (
            <SidebarGroup>
              <SidebarGroupLabel>Conversaciones</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {Array.from({ length: 5 }, (_, i) => (
                    <SidebarMenuItem key={i}>
                      <SidebarMenuSkeleton />
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {sessions.isError && (
            <p role="alert" className="px-4 py-3 text-sm text-muted-foreground">
              No se pudieron cargar tus conversaciones.{" "}
              <button
                className="font-medium text-primary underline underline-offset-4"
                onClick={() => sessions.refetch()}
              >
                Reintentar
              </button>
            </p>
          )}

          {sessions.isSuccess && (sessions.data?.length ?? 0) === 0 && (
            <p className="px-4 py-3 text-sm text-muted-foreground">
              Aún no tienes conversaciones. Escribe tu primera duda para
              empezar.
            </p>
          )}

          {groups.map((g) => (
            <SidebarGroup key={g.label}>
              <SidebarGroupLabel>
                {g.pinned && <PinIcon className="mr-1.5 size-3" />}
                {g.label}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {g.items.map((s) => (
                    <SidebarMenuItem key={s.id}>
                      <SidebarMenuButton
                        asChild
                        isActive={String(s.id) === activeId}
                        tooltip={s.title}
                      >
                        <NavLink to={`/c/${s.id}`} onClick={closeMobile}>
                          <MessageSquareIcon />
                          <span>{s.title}</span>
                        </NavLink>
                      </SidebarMenuButton>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <SidebarMenuAction
                            showOnHover
                            aria-label={`Opciones de “${s.title}”`}
                          >
                            <MoreHorizontalIcon />
                          </SidebarMenuAction>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          side={isMobile ? "bottom" : "right"}
                          align={isMobile ? "end" : "start"}
                        >
                          <DropdownMenuItem
                            onSelect={() =>
                              patch.mutate({ id: s.id, pinned: !s.pinned })
                            }
                          >
                            {s.pinned ? <PinOffIcon /> : <PinIcon />}{" "}
                            {s.pinned ? "Desfijar" : "Fijar"}
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => openRename(s)}>
                            <PencilIcon /> Renombrar
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => setToDelete(s)}
                          >
                            <Trash2Icon /> Eliminar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>

        <SidebarFooter className="gap-1 p-3">
          {role === "admin" && (
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Administración">
                  <NavLink to="/admin" onClick={closeMobile}>
                    <ShieldIcon /> Administración
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          )}
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <SidebarMenuButton
                    size="lg"
                    className="data-[state=open]:bg-sidebar-accent"
                  >
                    <Avatar className="size-8 rounded-lg">
                      <AvatarFallback className="rounded-lg bg-accent text-xs font-medium text-accent-foreground">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left leading-tight">
                      <span className="truncate text-sm font-medium">
                        {displayName(user) || "Cargando…"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {role === "admin" ? "Docente" : "Estudiante"}
                      </span>
                    </div>
                    <ChevronsUpDownIcon className="ml-auto size-4" />
                  </SidebarMenuButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  side={isMobile ? "bottom" : "top"}
                  align="end"
                  className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
                >
                  <DropdownMenuLabel className="flex items-center justify-between gap-2 font-normal">
                    <span className="truncate text-sm">{user?.email}</span>
                    <Badge variant={role === "admin" ? "default" : "secondary"}>
                      {role === "admin" ? "Admin" : "Estudiante"}
                    </Badge>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => {
                      closeMobile();
                      navigate("/profile");
                    }}
                  >
                    <UserIcon /> Mi perfil
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={logout}>
                    <LogOutIcon /> Cerrar sesión
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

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
}
