import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import type { UserRole } from '@/types/ledger';

export function ProtectedRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles?: UserRole[] }) {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-muted-foreground text-sm">Syncing with node...</div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  // Require entity registration before accessing dashboard
  if (profile && !profile.entity_id) {
    return <Navigate to="/setup" replace />;
  }

  if (allowedRoles && profile && !allowedRoles.includes(profile.role)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="max-w-md text-center">
          <h1 className="text-5xl font-bold mb-2">403</h1>
          <p className="text-muted-foreground mb-4">Forbidden</p>
          <p className="text-sm text-muted-foreground">
            You do not have permission to access this resource.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
