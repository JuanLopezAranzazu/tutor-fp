import { SearchIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Outlet, useMatch } from "react-router-dom";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { useSessions } from "@/lib/queries";
import { AppSidebar } from "./app-sidebar";
import { CommandPalette } from "./command-palette";

const isMac =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.userAgent);

function PageTitle() {
  const sessionId = useMatch("/c/:sessionId")?.params.sessionId;
  const onAdmin = useMatch("/admin");
  const onProfile = useMatch("/profile");
  const onQuiz = useMatch("/quiz/*");
  const sessions = useSessions();
  const title = onProfile
    ? "Mi perfil"
    : onQuiz
      ? "Quiz"
      : onAdmin
        ? "Administración"
        : sessionId
          ? (sessions.data?.find((s) => String(s.id) === sessionId)?.title ??
            "Conversación")
          : "Nueva conversación";
  return <h1 className="truncate text-sm font-medium">{title}</h1>;
}

export default function AppLayout() {
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <SidebarProvider className="h-svh">
      <AppSidebar />
      <SidebarInset className="min-h-0 min-w-0 overflow-hidden">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3">
          <SidebarTrigger aria-label="Mostrar u ocultar el panel lateral" />
          <Separator
            orientation="vertical"
            className="mr-1 data-[orientation=vertical]:h-4"
          />
          <PageTitle />
          <div className="ml-auto flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              className="gap-2 text-muted-foreground"
              onClick={() => setPaletteOpen(true)}
            >
              <SearchIcon className="size-4" />
              <span className="hidden sm:inline">Buscar</span>
              <kbd className="hidden rounded border bg-muted px-1.5 font-mono text-[0.7rem] sm:inline">
                {isMac ? "⌘" : "Ctrl"} K
              </kbd>
            </Button>
            <ThemeToggle />
          </div>
        </header>
        <Outlet />
      </SidebarInset>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </SidebarProvider>
  );
}
