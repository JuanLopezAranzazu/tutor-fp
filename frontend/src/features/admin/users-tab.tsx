import { useMutation } from "@tanstack/react-query";
import { UserPlusIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  PasswordInput,
  PasswordInputGroup,
  PasswordInputInput,
  PasswordInputTrigger,
} from "@/components/ui/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/api";
import type { Role } from "@/lib/types";

export function UsersTab() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("student");
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () => api.createUser(email.trim(), password, role),
    onSuccess: (u) => {
      toast.success(`Usuario ${u.email} creado`);
      setOpen(false);
      setEmail("");
      setPassword("");
      setRole("student");
      setError(null);
    },
    onError: (e) => setError(e.message),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8)
      return setError("La contraseña debe tener al menos 8 caracteres.");
    create.mutate();
  };

  return (
    <section className="space-y-4" aria-labelledby="users-title">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 id="users-title" className="text-lg font-semibold">
            Usuarios
          </h2>
          <p className="text-sm text-muted-foreground">
            Crea cuentas de estudiante o de docente directamente.
          </p>
        </div>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button>
              <UserPlusIcon /> Nuevo usuario
            </Button>
          </SheetTrigger>
          <SheetContent>
            <form onSubmit={submit} className="flex h-full flex-col">
              <SheetHeader>
                <SheetTitle>Nuevo usuario</SheetTitle>
                <SheetDescription>
                  La persona podrá iniciar sesión de inmediato con estos datos.
                </SheetDescription>
              </SheetHeader>
              <div className="flex-1 space-y-4 px-4">
                <div className="space-y-2">
                  <Label htmlFor="u-email">Correo</Label>
                  <Input
                    id="u-email"
                    type="email"
                    autoComplete="off"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="u-pass">Contraseña inicial</Label>
                  <PasswordInput className="w-full">
                    <PasswordInputGroup>
                      <PasswordInputInput
                        id="u-pass"
                        autoComplete="new-password"
                        placeholder="Crea tu contraseña"
                        className="[&::-ms-reveal]:hidden"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        aria-invalid={!!error}
                        aria-describedby={error ? "u-error" : undefined}
                      />

                      <PasswordInputTrigger />
                    </PasswordInputGroup>
                  </PasswordInput>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="u-role">Rol</Label>
                  <Select
                    value={role}
                    onValueChange={(v) => setRole(v as Role)}
                  >
                    <SelectTrigger id="u-role" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="student">Estudiante</SelectItem>
                      <SelectItem value="admin">
                        Docente (administrador)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {error && (
                  <p
                    id="u-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {error}
                  </p>
                )}
              </div>
              <SheetFooter>
                <Button
                  type="submit"
                  disabled={!email || !password || create.isPending}
                >
                  {create.isPending && <Spinner />} Crear usuario
                </Button>
              </SheetFooter>
            </form>
          </SheetContent>
        </Sheet>
      </div>
      <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
        El servidor aún no ofrece un listado de usuarios, por eso aquí solo se
        pueden crear cuentas.
      </p>
    </section>
  );
}
