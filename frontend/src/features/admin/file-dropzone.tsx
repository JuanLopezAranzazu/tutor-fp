import { FileTextIcon, UploadCloudIcon, XIcon } from "lucide-react";
import {
  useId,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

interface Props {
  file: File | null;
  /** Extensiones aceptadas, sin punto: ["pdf", "md"]. */
  extensions: string[];
  hint: string;
  disabled?: boolean;
  error?: string | null;
  /** Recibe el archivo elegido; la validación (tipo, tamaño) la hace quien lo usa. */
  onSelect: (file: File) => void;
  onClear: () => void;
  onError: (message: string) => void;
}

/** Zona de carga: arrastrar y soltar, clic o teclado (Intro/Espacio). Un solo archivo. */
export function FileDropzone({
  file,
  extensions,
  hint,
  disabled,
  error,
  onSelect,
  onClear,
  onError,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const hintId = useId();
  const errorId = useId();

  const open = () => !disabled && inputRef.current?.click();

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open();
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (disabled) return;
    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;
    if (files.length > 1) return onError("Sube un solo archivo a la vez.");
    onSelect(files[0]);
  };

  return (
    <div>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        aria-label={
          file
            ? `Archivo seleccionado: ${file.name}. Pulsa para cambiarlo`
            : "Elegir archivo para subir"
        }
        aria-describedby={`${hintId}${error ? ` ${errorId}` : ""}`}
        onClick={open}
        onKeyDown={onKeyDown}
        onDragEnter={(e) => {
          e.preventDefault();
          dragDepth.current += 1;
          if (!disabled) setDragging(true);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={() => {
          dragDepth.current -= 1;
          if (dragDepth.current <= 0) setDragging(false);
        }}
        onDrop={onDrop}
        className={cn(
          "flex min-h-32 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center outline-none transition-colors",
          "hover:bg-accent/50 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40",
          dragging && "border-primary bg-accent",
          error && "border-destructive/60",
          disabled && "pointer-events-none cursor-not-allowed opacity-60",
        )}
      >
        {file ? (
          <div className="flex w-full max-w-sm items-center gap-3 rounded-md border bg-card p-3 text-left">
            <FileTextIcon
              className="size-8 shrink-0 text-primary"
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{file.name}</p>
              <p className="text-xs text-muted-foreground">
                {formatSize(file.size)}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 shrink-0"
              aria-label="Quitar archivo"
              disabled={disabled}
              onClick={(e) => {
                e.stopPropagation();
                onClear();
                if (inputRef.current) inputRef.current.value = "";
              }}
            >
              <XIcon className="size-4" />
            </Button>
          </div>
        ) : (
          <>
            <UploadCloudIcon
              className={cn(
                "size-8 text-muted-foreground",
                dragging && "text-primary",
              )}
              aria-hidden
            />
            <p className="text-sm">
              {dragging ? (
                "Suelta el archivo aquí"
              ) : (
                <>
                  Arrastra un archivo aquí o{" "}
                  <span className="font-medium text-primary underline underline-offset-4">
                    elígelo desde tu equipo
                  </span>
                </>
              )}
            </p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          tabIndex={-1}
          className="sr-only"
          accept={extensions.map((e) => `.${e}`).join(",")}
          disabled={disabled}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onSelect(f);
            e.target.value = ""; // permite volver a elegir el mismo archivo tras quitarlo
          }}
        />
      </div>
      <p id={hintId} className="mt-2 text-xs text-muted-foreground">
        {hint}
      </p>
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
