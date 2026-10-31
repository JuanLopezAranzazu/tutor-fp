import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ChevronsUpDownIcon,
  LogOutIcon,
  MessageSquareIcon,
  MoreHorizontalIcon,
  PlusIcon,
  ShieldIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";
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
import { keys, useSessions } from "@/lib/queries";
import type { ChatSession } from "@/lib/types";

export function AppSidebar() {
  const { user, role, logout } = useAuth();
  const { isMobile, setOpenMobile } = useSidebar();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const activeId = useMatch("/c/:sessionId")?.params.sessionId;
  const sessions = useSessions();
  const [toDelete, setToDelete] = useState<ChatSession | null>(null);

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
  const groups = groupSessions(sessions.data ?? []);
  const initials = (user?.email ?? "?").slice(0, 2).toUpperCase();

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

          {sessions.isSuccess && groups.length === 0 && (
            <p className="px-4 py-3 text-sm text-muted-foreground">
              Aún no tienes conversaciones. Escribe tu primera duda para
              empezar.
            </p>
          )}

          {groups.map((g) => (
            <SidebarGroup key={g.label}>
              <SidebarGroupLabel>{g.label}</SidebarGroupLabel>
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
                        {user?.email ?? "Cargando…"}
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
