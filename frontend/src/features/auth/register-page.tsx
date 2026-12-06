import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import {
  PasswordInput,
  PasswordInputGroup,
  PasswordInputInput,
  PasswordInputTrigger,
} from "@/components/ui/password-input";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { validateEmail, validatePassword } from "@/lib/validation";
import { AuthShell } from "./auth-shell";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<{
    email?: string;
    password?: string;
    code?: string;
    form?: string;
  }>({});
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    if (emailError) next.email = emailError;
    if (passwordError) next.password = passwordError;
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      await register(email, password, code);
      navigate("/", { replace: true });
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      const message =
        err instanceof Error ? err.message : "No se pudo crear la cuenta.";
      setErrors(
        status === 403
          ? { code: message }
          : status === 409
            ? { email: message }
            : { form: message },
      );
      setBusy(false);
    }
  }
  return (
    <AuthShell
      title="Crea tu cuenta"
      subtitle="Es gratis para estudiantes del curso."
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="email">Correo</Label>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "email-error" : undefined}
          />
          {errors.email && (
            <p
              id="email-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {errors.email}
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Contraseña</Label>

          <PasswordInput className="w-full" invalid={!!errors.password}>
            <PasswordInputGroup>
              <PasswordInputInput
                id="password"
                placeholder="Crea una contraseña"
                autoComplete="new-password"
                className="[&::-ms-reveal]:hidden"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby="password-hint"
              />

              <PasswordInputTrigger />
            </PasswordInputGroup>
          </PasswordInput>

          <p
            id="password-hint"
            className={
              errors.password
                ? "text-sm text-destructive"
                : "text-sm text-muted-foreground"
            }
            role={errors.password ? "alert" : undefined}
          >
            {errors.password ?? "Mínimo 8 caracteres."}
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="code">Código del curso (opcional)</Label>
          <Input
            id="code"
            autoComplete="off"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            aria-invalid={!!errors.code}
            aria-describedby={errors.code ? "code-error" : "code-hint"}
          />
          {errors.code ? (
            <p
              id="code-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {errors.code}
            </p>
          ) : (
            <p id="code-hint" className="text-sm text-muted-foreground">
              Si tu docente te dio uno, escríbelo aquí.
            </p>
          )}
        </div>
        {errors.form && (
          <p role="alert" className="text-sm text-destructive">
            {errors.form}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy && <Spinner />} Crear cuenta
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">
        ¿Ya tienes cuenta?{" "}
        <Link
          to="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Inicia sesión
        </Link>
      </p>
    </AuthShell>
  );
}
