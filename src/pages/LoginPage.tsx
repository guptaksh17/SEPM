import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Leaf } from 'lucide-react';
import type { UserRole } from '@/types/ledger';
import { toast } from 'sonner';

const roles: { value: UserRole; label: string }[] = [
  { value: 'farmer', label: 'Herb Farmer' },
  { value: 'logistics', label: 'Logistics Handler' },
  { value: 'inspector', label: 'Quality Inspector' },
  { value: 'manufacturer', label: 'Manufacturer' },
  { value: 'certifier', label: 'Certifying Body' },
  { value: 'regulator', label: 'Regulatory Authority' },
];

export default function LoginPage() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('farmer');
  const [loading, setLoading] = useState(false);
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isSignUp) {
        await signUp(email, password, role, fullName);
        toast.success('Account created! Check your email to verify.');
      } else {
        await signIn(email, password);
        toast.success('Block confirmed. Welcome back.');
        // Navigate happens via auth state change
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center gap-2 mb-8">
          <Leaf className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold text-foreground">AyurChain</h1>
        </div>
        <div className="bg-card p-8 rounded-xl shadow-card border border-border">
          <h2 className="text-xl font-bold text-foreground mb-1">{isSignUp ? 'Join the Network' : 'Access Portal'}</h2>
          <p className="text-sm text-muted-foreground mb-6">
            {isSignUp ? 'Register as a network participant.' : 'Sign in to your dashboard.'}
          </p>
          <form onSubmit={handleSubmit} className="space-y-4">
            {isSignUp && (
              <>
                <div>
                  <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Full Name</Label>
                  <Input value={fullName} onChange={e => setFullName(e.target.value)} required className="mt-1" />
                </div>
                <div>
                  <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Role</Label>
                  <select
                    value={role}
                    onChange={e => setRole(e.target.value as UserRole)}
                    className="mt-1 w-full h-10 px-3 rounded-lg bg-background border border-input text-sm focus:ring-2 focus:ring-ring transition-all"
                  >
                    {roles.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                </div>
              </>
            )}
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Email</Label>
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} required className="mt-1" />
            </div>
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Password</Label>
              <Input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} className="mt-1" />
            </div>
            <Button type="submit" variant="hero" className="w-full" disabled={loading}>
              {loading ? 'Hashing...' : isSignUp ? 'Register Node' : 'Authenticate'}
            </Button>
          </form>
          <div className="mt-4 text-center">
            <button onClick={() => setIsSignUp(!isSignUp)} className="text-sm text-primary hover:underline">
              {isSignUp ? 'Already registered? Sign in' : 'New participant? Register'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
