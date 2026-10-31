import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";

function SocraticPreview() {
  return (
    <div className="mx-auto w-full max-w-md space-y-4" aria-hidden>
      <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-card px-4 py-2.5 text-sm shadow-xs ring-1 ring-border">
        Necesito una función que sume los elementos de una lista, ¿me das el
        código?
      </div>
      <div className="space-y-3 text-[0.9375rem] leading-7">
        <p>
          Te voy a guiar para que la escribas tú. Una lista en Haskell es{" "}
          <em>vacía</em> o tiene una <em>cabeza</em> y una <em>cola</em>. Con
          esa forma, la suma se define por casos.
        </p>
        <p className="border-l-4 border-highlight-bar bg-highlight px-4 py-2.5 font-medium text-highlight-foreground">
          ¿Cuánto debería valer la suma de una lista vacía?
        </p>
      </div>
    </div>
  );
}

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <main className="flex flex-col px-6 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Brand />
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 mb-7 text-sm text-muted-foreground">
            {subtitle}
          </p>
          {children}
        </div>
      </main>
      <aside className="hidden flex-col justify-center gap-10 border-l bg-muted/50 p-12 lg:flex">
        <div className="mx-auto w-full max-w-md">
          <h2 className="text-balance text-3xl font-semibold tracking-tight">
            Aquí nadie te da la respuesta. Te ayudamos a encontrarla.
          </h2>
          <p className="mt-3 text-muted-foreground">
            El tutor responde con el material de tu curso y avanza un paso por
            vez.
          </p>
        </div>
        <SocraticPreview />
      </aside>
    </div>
  );
}
