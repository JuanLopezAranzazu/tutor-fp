import { type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth";
import AppLayout from "@/layout/app-layout";
import ChatPage from "@/features/chat/chat-page";
import LoginPage from "@/features/auth/login-page";
import RegisterPage from "@/features/auth/register-page";
import QuizPage from "@/features/quiz/quiz-page";
import QuizSession from "@/features/quiz/quiz-session";
import ProfilePage from "@/features/profile/profile-page";
import AdminPage from "@/features/admin/admin-page";
import StatsPage from "@/features/stats/stats-page";
import HelpPage from "@/features/help/help-page";

function FullScreenStatus({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-svh place-items-center p-6">{children}</div>
  );
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { status, retry, logout } = useAuth();
  const location = useLocation();
  if (status === "anonymous")
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (status === "loading")
    return (
      <FullScreenStatus>
        <div className="w-64 space-y-3" role="status" aria-label="Cargando">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </FullScreenStatus>
    );
  if (status === "error")
    return (
      <FullScreenStatus>
        <div role="alert" className="max-w-sm text-center">
          <p className="font-medium">No se pudo conectar con el servidor.</p>
          <div className="mt-4 flex justify-center gap-2">
            <Button onClick={retry}>Reintentar</Button>
            <Button variant="outline" onClick={logout}>
              Cerrar sesión
            </Button>
          </div>
        </div>
      </FullScreenStatus>
    );
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { role } = useAuth();
  return role === "admin" ? <>{children}</> : <Navigate to="/" replace />;
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  return status === "anonymous" ? <>{children}</> : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnly>
            <LoginPage />
          </PublicOnly>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnly>
            <RegisterPage />
          </PublicOnly>
        }
      />
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<ChatPage />} />
        <Route path="c/:sessionId" element={<ChatPage />} />
        <Route path="quiz" element={<QuizPage />} />
        <Route path="quiz/:quizId" element={<QuizSession />} />
        <Route path="stats" element={<StatsPage />} />
        <Route path="help" element={<HelpPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route
          path="admin"
          element={
            <RequireAdmin>
              <AdminPage />
            </RequireAdmin>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
