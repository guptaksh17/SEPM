import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { useEntity } from '@/hooks/useEntity';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Award, AlertTriangle, Search } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { Certificate, Entity } from '@/types/ledger';

export default function CertifierDashboard() {
  const { user, profile } = useAuth();
  const { entity } = useEntity(user?.id, profile?.entity_id);
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [targetType, setTargetType] = useState<'entity' | 'batch'>('entity');
  const [targetSearch, setTargetSearch] = useState('');
  const [targetEntity, setTargetEntity] = useState<Entity | null>(null);
  const [certType, setCertType] = useState('organic');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split('T')[0]);
  const [expiryDate, setExpiryDate] = useState('');
  const [loading, setLoading] = useState(false);

  const loadCerts = () => {
    supabase.from('certificates').select('*').order('created_at', { ascending: false }).then(({ data }) => {
      setCerts((data || []) as unknown as Certificate[]);
    });
  };

  useEffect(() => { loadCerts(); }, []);

  const isExpired = (expiry: string) => new Date(expiry) < new Date();

  const searchTarget = async () => {
    if (targetType === 'entity') {
      // Search by entity name or ID
      const { data } = await supabase.from('entities').select('*')
        .or(`name.ilike.%${targetSearch}%,id.eq.${targetSearch.length === 36 ? targetSearch : '00000000-0000-0000-0000-000000000000'}`)
        .limit(1).single();
      if (data) {
        setTargetEntity(data as unknown as Entity);
      } else {
        toast.error('Entity not found');
        setTargetEntity(null);
      }
    }
  };

  const issueCert = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const ipfsHash = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, '0')).join('');
      const targetId = targetType === 'entity' && targetEntity ? targetEntity.id : targetSearch;
      await supabase.from('certificates').insert({
        issuer_id: user.id,
        target_type: targetType,
        target_id: targetId,
        cert_type: certType,
        issue_date: issueDate,
        expiry_date: expiryDate,
        ipfs_hash: ipfsHash,
      } as any);
      toast.success('Certificate issued on-chain');
      setTargetSearch(''); setExpiryDate(''); setTargetEntity(null);
      loadCerts();
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  return (
    <DashboardLayout title="Certificate Portal">
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-card p-6 rounded-xl shadow-card border border-border space-y-4">
          {entity && (
            <div className="bg-muted/50 p-3 rounded-lg mb-2">
              <p className="text-sm font-semibold text-foreground">{entity.name}</p>
              <p className="text-xs text-muted-foreground">Recognized Body: {entity.accreditation || 'N/A'}</p>
            </div>
          )}
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-primary" />
            <h3 className="font-semibold text-foreground">Issue Certificate</h3>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Target Type</Label>
              <select value={targetType} onChange={e => setTargetType(e.target.value as 'entity' | 'batch')}
                className="mt-1 w-full h-10 px-3 rounded-lg bg-background border border-input text-sm">
                <option value="entity">Farm / Facility</option>
                <option value="batch">Batch</option>
              </select>
            </div>
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Cert Type</Label>
              <select value={certType} onChange={e => setCertType(e.target.value)}
                className="mt-1 w-full h-10 px-3 rounded-lg bg-background border border-input text-sm">
                <option value="organic">Organic</option>
                <option value="pesticide-free">Pesticide-Free</option>
                <option value="gmp">GMP Compliant</option>
                <option value="ayush">AYUSH Certified</option>
              </select>
            </div>
          </div>
          <div>
            <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              {targetType === 'entity' ? 'Search Farm / Facility Name' : 'Batch ID'}
            </Label>
            <div className="flex gap-2 mt-1">
              <Input value={targetSearch} onChange={e => setTargetSearch(e.target.value)}
                placeholder={targetType === 'entity' ? 'e.g., GreenLeaf Farms' : 'e.g., AYR-...'} />
              {targetType === 'entity' && <Button variant="outline" onClick={searchTarget}><Search className="h-4 w-4" /></Button>}
            </div>
            {targetEntity && (
              <div className="mt-2 p-2 bg-secondary/5 rounded-lg border border-secondary/20">
                <p className="text-sm font-medium text-foreground">{targetEntity.name}</p>
                <p className="text-xs text-muted-foreground">{targetEntity.entity_type} · {targetEntity.location}</p>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Issue Date</Label>
              <Input type="date" value={issueDate} onChange={e => setIssueDate(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Expiry Date</Label>
              <Input type="date" value={expiryDate} onChange={e => setExpiryDate(e.target.value)} className="mt-1" />
            </div>
          </div>
          <Button variant="hero" className="w-full" onClick={issueCert}
            disabled={loading || !targetSearch || !expiryDate || (targetType === 'entity' && !targetEntity)}>
            {loading ? 'Hashing...' : 'Issue Certificate'}
          </Button>
        </div>

        <div>
          <h3 className="text-sm font-bold text-foreground mb-3">Issued Certificates</h3>
          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {certs.map(c => (
              <div key={c.id} className={`bg-card p-4 rounded-lg shadow-sm border ${isExpired(c.expiry_date) ? 'border-destructive/30 integrity-failure' : 'border-border'}`}>
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-sm font-medium text-foreground capitalize">{c.cert_type}</p>
                    <p className="text-xs text-muted-foreground">Target: {c.target_id.substring(0, 12)}...</p>
                    <p className="text-xs text-muted-foreground font-mono">IPFS: {c.ipfs_hash?.substring(0, 12)}...</p>
                  </div>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    isExpired(c.expiry_date)
                      ? 'bg-destructive/10 text-destructive'
                      : c.status === 'revoked' ? 'bg-destructive/10 text-destructive' : 'bg-secondary/10 text-secondary'
                  }`}>
                    {isExpired(c.expiry_date) ? 'EXPIRED' : c.status.toUpperCase()}
                  </span>
                </div>
                {isExpired(c.expiry_date) && (
                  <div className="flex items-center gap-1 mt-2 text-xs text-destructive">
                    <AlertTriangle className="h-3 w-3" /> Certificate expired {c.expiry_date}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
