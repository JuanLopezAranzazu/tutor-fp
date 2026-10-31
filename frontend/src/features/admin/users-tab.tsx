import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  KeyRoundIcon,
  MoreHorizontalIcon,
  ShieldIcon,
  ShieldOffIcon,
  Trash2Icon,
  UserCheckIcon,
  UserPlusIcon,
  UserXIcon,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  PasswordInput,
  PasswordInputGroup,
  PasswordInputInput,
  PasswordInputTrigger,
} from "@/components/ui/password-input";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { keys, useUsers } from "@/lib/queries";
import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  validateEmail,
  validatePassword,
} from "@/lib/validation";
import type { AdminUser, Role } from "@/lib/types";

const dateFmt = new Intl.DateTimeFormat("es", { dateStyle: "medium" });

function CreateUserSheet() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("student");
  const [errors, setErrors] = useState<{
    email?: string;
    password?: string;
    form?: string;
  }>({});

  const create = useMutation({
    mutationFn: () => api.createUser(email.trim(), password, role),
    onSuccess: (u) => {
      qc.invalidateQueries({ queryKey: keys.users });
      toast.success(`Usuario ${u.email} creado`);
      setOpen(false);
      setEmail("");
      setPassword("");
      setRole("student");
      setErrors({});
    },
    onError: (e) =>
      setErrors(
        e instanceof ApiError && e.status === 409
          ? { email: e.message }
          : { form: e.message },
      ),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    if (emailError) next.email = emailError;
    if (passwordError) next.password = passwordError;
    setErrors(next);
    if (Object.keys(next).length === 0) create.mutate();
  };

  return (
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
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "u-email-error" : undefined}
              />
              {errors.email && (
                <p
                  id="u-email-error"
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {errors.email}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="u-pass">Contraseña inicial</Label>
              <PasswordInput className="w-full" invalid={!!errors.password}>
                <PasswordInputGroup>
                  <PasswordInputInput
                    id="u-pass"
                    autoComplete="new-password"
                    placeholder="Crea tu contraseña"
                    className="[&::-ms-reveal]:hidden"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={!!errors.password}
                    aria-describedby={
                      errors.password ? "u-password-error" : undefined
                    }
                  />

                  <PasswordInputTrigger />
                </PasswordInputGroup>
              </PasswordInput>
              <p
                id="u-pass-hint"
                role={errors.password ? "alert" : undefined}
                className={
                  errors.password
                    ? "text-sm text-destructive"
                    : "text-sm text-muted-foreground"
                }
              >
                {errors.password ??
                  `Entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres.`}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="u-role">Rol</Label>
              <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                <SelectTrigger id="u-role" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="student">Estudiante</SelectItem>
                  <SelectItem value="admin">Docente (administrador)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {errors.form && (
              <p role="alert" className="text-sm text-destructive">
                {errors.form}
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
  );
}

export function UsersTab() {
  const qc = useQueryClient();
  const { user: me } = useAuth();
  const users = useUsers();
  const [query, setQuery] = useState("");
  const [resetFor, setResetFor] = useState<AdminUser | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [toDelete, setToDelete] = useState<AdminUser | null>(null);

  const patch = useMutation({
    mutationFn: ({
      id,
      ...p
    }: {
      id: number;
      role?: Role;
      active?: boolean;
      password?: string;
    }) => api.updateUser(id, p),
    onSuccess: (u, v) => {
      qc.invalidateQueries({ queryKey: keys.users });
      if (v.password) toast.success(`Contraseña de ${u.email} restablecida`);
      else if (v.active !== undefined)
        toast.success(
          v.active ? `${u.email} reactivado` : `${u.email} desactivado`,
        );
      else
        toast.success(
          `${u.email} ahora es ${u.role === "admin" ? "docente" : "estudiante"}`,
        );
      if (v.password) {
        setResetFor(null);
        setNewPassword("");
      }
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (id: number) => api.deleteUser(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.users });
      toast.success("Usuario eliminado");
    },
    onError: (e) => toast.error(e.message),
    onSettled: () => setToDelete(null),
  });

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (users.data ?? []).filter(
      (u) => !q || u.email.toLowerCase().includes(q),
    );
  }, [users.data, query]);

  const submitReset = (e: FormEvent) => {
    e.preventDefault();
    if (resetFor && !validatePassword(newPassword))
      patch.mutate({ id: resetFor.id, password: newPassword });
  };

  return (
    <section className="space-y-4" aria-labelledby="users-title">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="users-title" className="text-lg font-semibold">
            Usuarios
          </h2>
          <p className="text-sm text-muted-foreground">
            Gestiona roles, acceso y contraseñas.
          </p>
        </div>
        <CreateUserSheet />
      </div>

      <div>
        <Label htmlFor="user-search" className="sr-only">
          Buscar usuario por correo
        </Label>
        <Input
          id="user-search"
          type="search"
          placeholder="Buscar por correo…"
          className="max-w-xs"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Correo</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="hidden text-right sm:table-cell">
                Conversaciones
              </TableHead>
              <TableHead className="hidden md:table-cell">Alta</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.isPending &&
              Array.from({ length: 4 }, (_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={6}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {users.isError && (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  No se pudo cargar la lista.{" "}
                  <button
                    className="font-medium text-primary underline underline-offset-4"
                    onClick={() => users.refetch()}
                  >
                    Reintentar
                  </button>
                </TableCell>
              </TableRow>
            )}
            {users.isSuccess && rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-10 text-center text-sm text-muted-foreground"
                >
                  {query
                    ? "Ningún usuario coincide con la búsqueda."
                    : "Aún no hay usuarios."}
                </TableCell>
              </TableRow>
            )}
            {rows.map((u) => {
              const isSelf = u.id === me?.id;
              return (
                <TableRow
                  key={u.id}
                  className={u.active ? undefined : "text-muted-foreground"}
                >
                  <TableCell className="font-medium">
                    {u.email}{" "}
                    {isSelf && (
                      <Badge variant="outline" className="ml-1.5">
                        Tú
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={u.role === "admin" ? "default" : "secondary"}
                    >
                      {u.role === "admin" ? "Docente" : "Estudiante"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={u.active ? "outline" : "destructive"}>
                      {u.active ? "Activo" : "Desactivado"}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">
                    {u.conversations}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {dateFmt.format(new Date(u.created_at))}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          aria-label={`Acciones para ${u.email}`}
                        >
                          <MoreHorizontalIcon className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() => {
                            setNewPassword("");
                            setResetFor(u);
                          }}
                        >
                          <KeyRoundIcon /> Restablecer contraseña
                        </DropdownMenuItem>
                        {!isSelf && (
                          <>
                            <DropdownMenuItem
                              onSelect={() =>
                                patch.mutate({
                                  id: u.id,
                                  role:
                                    u.role === "admin" ? "student" : "admin",
                                })
                              }
                            >
                              {u.role === "admin" ? (
                                <ShieldOffIcon />
                              ) : (
                                <ShieldIcon />
                              )}
                              {u.role === "admin"
                                ? "Pasar a estudiante"
                                : "Pasar a docente"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() =>
                                patch.mutate({ id: u.id, active: !u.active })
                              }
                            >
                              {u.active ? <UserXIcon /> : <UserCheckIcon />}{" "}
                              {u.active ? "Desactivar" : "Reactivar"}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onSelect={() => setToDelete(u)}
                            >
                              <Trash2Icon /> Eliminar
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <Dialog
        open={!!resetFor}
        onOpenChange={(o) => !o && !patch.isPending && setResetFor(null)}
      >
        <DialogContent className="sm:max-w-md">
          <form onSubmit={submitReset} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Restablecer contraseña</DialogTitle>
              <DialogDescription>
                Define una nueva contraseña para {resetFor?.email}. Compártela
                por un canal seguro.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="reset-pass">Nueva contraseña</Label>
              <PasswordInput className="w-full">
                <PasswordInputGroup>
                  <PasswordInputInput
                    id="reset-pass"
                    autoComplete="new-password"
                    autoFocus
                    placeholder="Nueva contraseña"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    aria-describedby="reset-hint"
                  />

                  <PasswordInputTrigger />
                </PasswordInputGroup>
              </PasswordInput>
              <p id="reset-hint" className="text-sm text-muted-foreground">
                Entre {PASSWORD_MIN} y {PASSWORD_MAX} caracteres.
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={patch.isPending}
                onClick={() => setResetFor(null)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={!!validatePassword(newPassword) || patch.isPending}
              >
                {patch.isPending && <Spinner />} Guardar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && !remove.isPending && setToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar a {toDelete?.email}?</AlertDialogTitle>
            <AlertDialogDescription>
              Se borrará su cuenta y sus {toDelete?.conversations ?? 0}{" "}
              conversaciones. No se puede deshacer. Si solo quieres quitarle el
              acceso, desactívalo.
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
    </section>
  );
}
