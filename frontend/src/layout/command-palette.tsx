import {
  LogOutIcon,
  MessageSquareIcon,
  MonitorIcon,
  MoonIcon,
  PlusIcon,
  ShieldIcon,
  SunIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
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

  const run = (fn: () => void) => () => {
    onOpenChange(false);
    fn();
  };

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
          <CommandItem onSelect={run(() => navigate("/"))}>
            <PlusIcon /> Nueva conversación
          </CommandItem>
          {role === "admin" && (
            <CommandItem onSelect={run(() => navigate("/admin"))}>
              <ShieldIcon /> Ir a administración
            </CommandItem>
          )}
          <CommandItem onSelect={run(() => setTheme("light"))}>
            <SunIcon /> Tema claro
          </CommandItem>
          <CommandItem onSelect={run(() => setTheme("dark"))}>
            <MoonIcon /> Tema oscuro
          </CommandItem>
          <CommandItem onSelect={run(() => setTheme("system"))}>
            <MonitorIcon /> Tema del sistema
          </CommandItem>
          <CommandItem onSelect={run(logout)}>
            <LogOutIcon /> Cerrar sesión
          </CommandItem>
        </CommandGroup>
        {sessions.data && sessions.data.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Conversaciones">
              {sessions.data.map((s) => (
                <CommandItem
                  key={s.id}
                  value={`${s.title} ${s.id}`}
                  onSelect={run(() => navigate(`/c/${s.id}`))}
                >
                  <MessageSquareIcon />
                  <span className="truncate">{s.title}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
