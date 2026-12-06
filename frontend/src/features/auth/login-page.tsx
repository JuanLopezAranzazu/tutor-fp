import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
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
import { useAuth } from "@/lib/auth";
import { AuthShell } from "./auth-shell";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo iniciar sesión.",
      );
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Inicia sesión"
      subtitle="Retoma tus conversaciones con el tutor."
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="email">Correo</Label>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!error}
            aria-describedby={error ? "form-error" : undefined}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Contraseña</Label>

          <PasswordInput className="w-full" invalid={!!error}>
            <PasswordInputGroup>
              <PasswordInputInput
                id="password"
                placeholder="Ingresa tu contraseña"
                autoComplete="current-password"
                className="[&::-ms-reveal]:hidden"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby={error ? "form-error" : undefined}
              />

              <PasswordInputTrigger />
            </PasswordInputGroup>
          </PasswordInput>
        </div>
        {error && (
          <p id="form-error" role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button
          type="submit"
          className="w-full"
          disabled={busy || !email || !password}
        >
          {busy && <Spinner />} Iniciar sesión
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">
        ¿Primera vez aquí?{" "}
        <Link
          to="/register"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Crea tu cuenta
        </Link>
      </p>
    </AuthShell>
  );
}
