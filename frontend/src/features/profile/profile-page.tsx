import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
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
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  PasswordInput,
  PasswordInputGroup,
  PasswordInputInput,
  PasswordInputTrigger,
} from "@/components/ui/password-input";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { User } from "@/lib/types";
import { displayName, initials } from "@/lib/user";
import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  validateEmail,
  validatePassword,
} from "@/lib/validation";

const dateFmt = new Intl.DateTimeFormat("es", { dateStyle: "long" });

function FieldError({ id, children }: { id: string; children?: string }) {
  return children ? (
    <p id={id} role="alert" className="text-sm text-destructive">
      {children}
    </p>
  ) : null;
}

function useSaveProfile(successMessage: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Parameters<typeof api.updateProfile>[0]) =>
      api.updateProfile(patch),
    onSuccess: (u) => {
      qc.setQueryData<User>(["me"], u);
      toast.success(successMessage);
    },
  });
}

function PersonalDataCard({ user }: { user: User }) {
  const save = useSaveProfile("Datos actualizados");
  const [name, setName] = useState(user.name ?? "");
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{
    email?: string;
    password?: string;
    form?: string;
  }>({});

  const emailChanged = email.trim().toLowerCase() !== user.email;
  const nameChanged = name.trim() !== (user.name ?? "");
  const dirty = emailChanged || nameChanged;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (emailChanged && validateEmail(email))
      next.email = validateEmail(email)!;
    if (emailChanged && !password)
      next.password = "Escribe tu contraseña actual para cambiar el correo.";
    setErrors(next);
    if (Object.keys(next).length) return;

    save.mutate(
      {
        ...(nameChanged && { name: name.trim() }),
        ...(emailChanged && { email: email.trim(), currentPassword: password }),
      },
      {
        onSuccess: () => {
          setPassword("");
          setErrors({});
        },
        onError: (err) => {
          const status = err instanceof ApiError ? err.status : 0;
          setErrors(
            status === 400
              ? { password: err.message }
              : status === 409
                ? { email: err.message }
                : { form: err.message },
          );
        },
      },
    );
  };

  return (
    <Card>
      <form onSubmit={submit} noValidate>
        <CardHeader>
          <CardTitle>Datos personales</CardTitle>
          <CardDescription>
            Así te identifica el tutor y verás tu cuenta en el panel lateral.
          </CardDescription>
        </CardHeader>
        <CardContent className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="p-name">Nombre (opcional)</Label>
            <Input
              id="p-name"
              maxLength={80}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="p-email">Correo</Label>
            <Input
              id="p-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "p-email-error" : undefined}
            />
            <FieldError id="p-email-error">{errors.email}</FieldError>
          </div>
          {emailChanged && (
            <div className="space-y-2">
              <Label htmlFor="p-email-pass">Contraseña actual</Label>
              <PasswordInput className="w-full" invalid={!!errors.password}>
                <PasswordInputGroup>
                  <PasswordInputInput
                    id="p-email-pass"
                    placeholder="Ingresa tu contraseña"
                    autoComplete="current-password"
                    className="[&::-ms-reveal]:hidden"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={!!errors.password}
                    aria-describedby={
                      errors.password
                        ? "p-email-pass-error"
                        : "p-email-pass-hint"
                    }
                    required
                  />

                  <PasswordInputTrigger />
                </PasswordInputGroup>
              </PasswordInput>
              {errors.password ? (
                <FieldError id="p-email-pass-error">
                  {errors.password}
                </FieldError>
              ) : (
                <p
                  id="p-email-pass-hint"
                  className="text-sm text-muted-foreground"
                >
                  Por seguridad, confirma tu identidad para cambiar el correo.
                </p>
              )}
            </div>
          )}
          <FieldError id="p-form-error">{errors.form}</FieldError>
        </CardContent>
        <CardFooter className="mt-6 justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={!dirty || save.isPending}
            onClick={() => {
              setName(user.name ?? "");
              setEmail(user.email);
              setPassword("");
              setErrors({});
            }}
          >
            Descartar
          </Button>
          <Button type="submit" disabled={!dirty || save.isPending}>
            {save.isPending && <Spinner />} Guardar cambios
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

function PasswordCard() {
  const save = useSaveProfile("Contraseña actualizada");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{
    current?: string;
    next?: string;
    confirm?: string;
    form?: string;
  }>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (!current) found.current = "Escribe tu contraseña actual.";
    const nextError = validatePassword(next);
    if (nextError) found.next = nextError;
    else if (next === current)
      found.next = "La nueva contraseña debe ser distinta de la actual.";
    if (next !== confirm) found.confirm = "Las contraseñas no coinciden.";
    setErrors(found);
    if (Object.keys(found).length) return;

    save.mutate(
      { newPassword: next, currentPassword: current },
      {
        onSuccess: () => {
          setCurrent("");
          setNext("");
          setConfirm("");
          setErrors({});
        },
        onError: (err) => {
          const status = err instanceof ApiError ? err.status : 0;
          setErrors(
            status === 400 ? { current: err.message } : { form: err.message },
          );
        },
      },
    );
  };

  return (
    <Card>
      <form onSubmit={submit} noValidate>
        <CardHeader>
          <CardTitle>Contraseña</CardTitle>
          <CardDescription>
            Usa entre {PASSWORD_MIN} y {PASSWORD_MAX} caracteres.
          </CardDescription>
        </CardHeader>
        <CardContent className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pw-current">Contraseña actual</Label>
            <PasswordInput className="w-full" invalid={!!errors.current}>
              <PasswordInputGroup>
                <PasswordInputInput
                  id="pw-current"
                  autoComplete="current-password"
                  className="[&::-ms-reveal]:hidden"
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                  aria-invalid={!!errors.current}
                  aria-describedby={
                    errors.current ? "pw-current-error" : undefined
                  }
                />

                <PasswordInputTrigger />
              </PasswordInputGroup>
            </PasswordInput>
            <FieldError id="pw-current-error">{errors.current}</FieldError>
          </div>
          <div className="space-y-2">
            <Label htmlFor="pw-new">Nueva contraseña</Label>
            <PasswordInput className="w-full" invalid={!!errors.next}>
              <PasswordInputGroup>
                <PasswordInputInput
                  id="pw-new"
                  autoComplete="new-password"
                  className="[&::-ms-reveal]:hidden"
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                  aria-invalid={!!errors.next}
                  aria-describedby={errors.next ? "pw-new-error" : undefined}
                />

                <PasswordInputTrigger />
              </PasswordInputGroup>
            </PasswordInput>
            <FieldError id="pw-new-error">{errors.next}</FieldError>
          </div>
          <div className="space-y-2">
            <Label htmlFor="pw-confirm">Repite la nueva contraseña</Label>
            <PasswordInput className="w-full" invalid={!!errors.confirm}>
              <PasswordInputGroup>
                <PasswordInputInput
                  id="pw-confirm"
                  autoComplete="new-password"
                  className="[&::-ms-reveal]:hidden"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  aria-invalid={!!errors.confirm}
                  aria-describedby={
                    errors.confirm ? "pw-confirm-error" : undefined
                  }
                />

                <PasswordInputTrigger />
              </PasswordInputGroup>
            </PasswordInput>
            <FieldError id="pw-confirm-error">{errors.confirm}</FieldError>
          </div>
          <FieldError id="pw-form-error">{errors.form}</FieldError>
        </CardContent>
        <CardFooter className="mt-6 justify-end">
          <Button
            type="submit"
            disabled={!current || !next || !confirm || save.isPending}
          >
            {save.isPending && <Spinner />} Cambiar contraseña
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

function DangerCard() {
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const remove = useMutation({
    mutationFn: () => api.deleteAccount(password),
    onSuccess: () => {
      toast.success("Tu cuenta fue eliminada");
      logout();
    },
    onError: (e) => setError(e.message),
  });

  const close = () => {
    if (remove.isPending) return;
    setOpen(false);
    setPassword("");
    setError(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password) remove.mutate();
  };

  return (
    <>
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-destructive">Eliminar cuenta</CardTitle>
          <CardDescription>
            Se borrará tu cuenta junto con todas tus conversaciones. Esta acción
            no se puede deshacer.
          </CardDescription>
        </CardHeader>
        <CardFooter className="mt-2 justify-end">
          <Button variant="destructive" onClick={() => setOpen(true)}>
            Eliminar mi cuenta
          </Button>
        </CardFooter>
      </Card>

      <AlertDialog open={open} onOpenChange={(o) => !o && close()}>
        <AlertDialogContent>
          <form onSubmit={submit} className="space-y-4">
            <AlertDialogHeader>
              <AlertDialogTitle>
                ¿Eliminar tu cuenta definitivamente?
              </AlertDialogTitle>
              <AlertDialogDescription>
                Perderás el acceso y todas tus conversaciones. Escribe tu
                contraseña para confirmar.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-2">
              <Label htmlFor="del-pass">Contraseña</Label>
              <PasswordInput className="w-full" invalid={!!error}>
                <PasswordInputGroup>
                  <PasswordInputInput
                    id="del-pass"
                    autoFocus
                    autoComplete="current-password"
                    className="[&::-ms-reveal]:hidden"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={!!error}
                    aria-describedby={error ? "del-error" : undefined}
                  />

                  <PasswordInputTrigger />
                </PasswordInputGroup>
              </PasswordInput>
              <FieldError id="del-error">{error ?? undefined}</FieldError>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel type="button" disabled={remove.isPending}>
                Cancelar
              </AlertDialogCancel>
              <Button
                type="submit"
                variant="destructive"
                disabled={!password || remove.isPending}
              >
                {remove.isPending && <Spinner />} Eliminar cuenta
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default function ProfilePage() {
  const { user } = useAuth();

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8">
        {!user ? (
          <Skeleton className="h-28 w-full" />
        ) : (
          <>
            <section
              aria-label="Resumen de la cuenta"
              className="flex items-center gap-4"
            >
              <Avatar className="size-16 rounded-xl">
                <AvatarFallback className="rounded-xl bg-accent text-xl font-medium text-accent-foreground">
                  {initials(user)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <h2 className="truncate text-xl font-semibold tracking-tight">
                  {displayName(user)}
                </h2>
                {user.name && (
                  <p className="truncate text-sm text-muted-foreground">
                    {user.email}
                  </p>
                )}
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <Badge
                    variant={user.role === "admin" ? "default" : "secondary"}
                  >
                    {user.role === "admin" ? "Docente" : "Estudiante"}
                  </Badge>
                  <span>
                    Miembro desde {dateFmt.format(new Date(user.created_at))}
                  </span>
                </div>
              </div>
            </section>
            <Separator />
            <PersonalDataCard
              key={`${user.email}|${user.name ?? ""}`}
              user={user}
            />
            <PasswordCard />
            <DangerCard />
          </>
        )}
      </div>
    </div>
  );
}
