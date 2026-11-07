import {
  BarChart3Icon,
  CircleHelpIcon,
  ClipboardCheckIcon,
  LogOutIcon,
  MessageSquareIcon,
  MonitorIcon,
  MoonIcon,
  PinIcon,
  PlusIcon,
  ShieldIcon,
  SunIcon,
  UserIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useAuth } from "@/lib/auth";
import { useSessions } from "@/lib/queries";

interface Action {
  id: string;
  label: string;
  icon: ReactNode;
  run: () => void;
  adminOnly?: boolean;
}

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const navigate = useNavigate();
  const { role, logout } = useAuth();
  const { setTheme } = useTheme();
  const sessions = useSessions();

  const go = (path: string) => () => {
    onOpenChange(false);
    navigate(path);
  };
  const done = (fn: () => void) => () => {
    onOpenChange(false);
    fn();
  };

  const actions: Action[] = [
    { id: "new", label: "Nueva conversación", icon: <PlusIcon />, run: go("/") },
    { id: "quiz", label: "Hacer un quiz", icon: <ClipboardCheckIcon />, run: go("/quiz") },
    { id: "stats", label: "Ver estadísticas", icon: <BarChart3Icon />, run: go("/stats") },
    { id: "help", label: "Abrir la ayuda", icon: <CircleHelpIcon />, run: go("/help") },
    { id: "profile", label: "Mi perfil", icon: <UserIcon />, run: go("/profile") },
    { id: "admin", label: "Ir a administración", icon: <ShieldIcon />, run: go("/admin"), adminOnly: true },
    { id: "light", label: "Tema claro", icon: <SunIcon />, run: done(() => setTheme("light")) },
    { id: "dark", label: "Tema oscuro", icon: <MoonIcon />, run: done(() => setTheme("dark")) },
    { id: "system", label: "Tema del sistema", icon: <MonitorIcon />, run: done(() => setTheme("system")) },
    { id: "logout", label: "Cerrar sesión", icon: <LogOutIcon />, run: done(logout) },
  ];
  const shownActions = actions.filter((a) => !a.adminOnly || role === "admin");

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Buscar"
      description="Busca conversaciones o ejecuta una acción"
    >
      <CommandInput placeholder="Busca una conversación o acción…" />
      <CommandList>
        <CommandEmpty>No hay resultados.</CommandEmpty>
        <CommandGroup heading="Acciones">
          {shownActions.map((a) => (
            <CommandItem key={a.id} onSelect={a.run}>
              {a.icon}
              <span>{a.label}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        {sessions.data && sessions.data.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Conversaciones">
              {sessions.data.map((s) => (
                <CommandItem
                  key={s.id}
                  value={`${s.title} ${s.id}`}
                  onSelect={go(`/c/${s.id}`)}
                >
                  <MessageSquareIcon />
                  <span className="truncate">{s.title}</span>
                  {s.pinned && <PinIcon className="ml-auto text-muted-foreground" aria-label="Fijada" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
