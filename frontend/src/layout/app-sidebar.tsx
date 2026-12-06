import {
  BarChart3Icon,
  ChevronsUpDownIcon,
  CircleHelpIcon,
  ClipboardCheckIcon,
  LogOutIcon,
  MessageSquareIcon,
  MoreHorizontalIcon,
  PinIcon,
  PlusIcon,
  ShieldIcon,
  UserIcon,
} from "lucide-react";
import { Link, NavLink, useMatch, useNavigate } from "react-router-dom";
import { Brand } from "@/components/brand";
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
import {
  SessionMenuItems,
  useSessionActions,
} from "@/features/chat/session-actions";
import { useAuth } from "@/lib/auth";
import { groupSessions } from "@/lib/dates";
import { displayName, initials as getInitials } from "@/lib/user";
import { useSessions } from "@/lib/queries";

export function AppSidebar() {
  const { user, role, logout } = useAuth();
  const { isMobile, setOpenMobile } = useSidebar();
  const navigate = useNavigate();
  const activeId = useMatch("/c/:sessionId")?.params.sessionId;
  const onQuiz = !!useMatch("/quiz/*");
  const onStats = !!useMatch("/stats");
  const sessions = useSessions();
  const actions = useSessionActions();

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
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={onStats}
                tooltip="Estadísticas"
              >
                <Link to="/stats" onClick={closeMobile}>
                  <BarChart3Icon /> Estadísticas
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
                          <SessionMenuItems session={s} actions={actions} />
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
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="Ayuda">
              <NavLink to="/help" onClick={closeMobile}>
                <CircleHelpIcon /> Ayuda
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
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

      {actions.dialogs}
    </>
  );
}
