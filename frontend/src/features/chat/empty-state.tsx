import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";

const STARTERS = [
  "No sé por dónde empezar a escribir una función recursiva",
  "¿Cuál es la diferencia entre map, filter y fold?",
  "¿Por qué mi función no es pura?",
  "Explícame la composición de funciones con un ejemplo",
];

export function EmptyState({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col justify-center px-4 py-10">
      <BrandMark className="mb-5 size-11 rounded-xl text-2xl" />
      <h2 className="text-2xl font-semibold tracking-tight text-balance">
        ¿Qué quieres entender hoy?
      </h2>
      <p className="mt-2 max-w-prose text-muted-foreground">
        Describe tu duda o pega el código que te está dando problemas. El tutor
        te hará preguntas para que llegues a la solución por tu cuenta.
      </p>
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        {STARTERS.map((s) => (
          <Button
            key={s}
            variant="outline"
            className="h-auto justify-start px-4 py-3 text-left font-normal whitespace-normal"
            onClick={() => onPick(s)}
          >
            {s}
          </Button>
        ))}
      </div>
    </div>
  );
}
