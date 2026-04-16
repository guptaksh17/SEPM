import { ReactNode, useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useEntity } from '@/hooks/useEntity';
import { Button } from '@/components/ui/button';
import { LogOut, Leaf, Building2 } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

interface NavItem {
  label: string;
  path: string;
}

const roleNavItems: Record<string, NavItem[]> = {
  farmer: [
    { label: 'Harvest', path: '/farmer' },
    { label: 'Crops', path: '/farmer/crops' },
    { label: 'Dispatches', path: '/farmer/dispatches' },
  ],
  inspector: [
    { label: 'Inspect', path: '/inspector' },
  ],
  logistics: [
    { label: 'Custody', path: '/logistics' },
  ],
  manufacturer: [
    { label: 'Inventory', path: '/manufacturer' },
    { label: 'Formulate', path: '/manufacturer/formulate' },
  ],
  certifier: [
    { label: 'Certificates', path: '/certifier' },
  ],
  regulator: [
    { label: 'Audit', path: '/regulator' },
    { label: 'Entities', path: '/regulator/entities' },
  ],
};

export function DashboardLayout({ children, title }: { children: ReactNode; title: string }) {
  const { profile, signOut, user } = useAuth();
  const { entity } = useEntity(user?.id, profile?.entity_id);
  const navigate = useNavigate();
  const location = useLocation();

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const navItems = profile ? roleNavItems[profile.role] || [] : [];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="container flex h-14 items-center justify-between">
          <div className="flex items-center gap-3">
            <Leaf className="h-5 w-5 text-primary" />
            <span className="font-bold text-foreground">AyurChain</span>
            {entity && (
              <div className="hidden sm:flex items-center gap-1.5 bg-muted px-2.5 py-1 rounded-full">
                <Building2 className="h-3 w-3 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground">{entity.name}</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full uppercase tracking-wider font-medium">
              {profile?.role}
            </span>
            <span className="text-sm text-muted-foreground hidden sm:block">{profile?.full_name}</span>
            <Button variant="ghost" size="icon" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
        {navItems.length > 1 && (
          <div className="container flex gap-1 pb-2">
            {navItems.map(item => (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={`text-xs font-medium px-3 py-1.5 rounded-full transition-colors ${
                  location.pathname === item.path
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>
      <main className="container py-6">
        <h1 className="text-2xl font-bold text-foreground mb-6">{title}</h1>
        {children}
      </main>
    </div>
  );
}
