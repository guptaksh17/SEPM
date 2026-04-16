import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useEntity } from '@/hooks/useEntity';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Leaf, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { ROLE_TO_ENTITY } from '@/types/ledger';
import type { EntityType } from '@/types/ledger';

const entityLabels: Record<EntityType, string> = {
  farm: 'Farm / Herb Garden',
  lab: 'Testing Laboratory',
  transport: 'Transport / Fleet Company',
  factory: 'Manufacturing Unit',
  certifier: 'Certifying Agency',
  regulator: 'Regulatory Authority',
};

export default function EntitySetup() {
  const { user, profile, refreshProfile } = useAuth();
  const { createEntity } = useEntity(user?.id, profile?.entity_id);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [license, setLicense] = useState('');
  const [totalAcres, setTotalAcres] = useState('');
  const [organicCertified, setOrganicCertified] = useState(false);
  const [gmpLicense, setGmpLicense] = useState('');
  const [accreditation, setAccreditation] = useState('');
  const [loading, setLoading] = useState(false);

  if (!profile) return null;

  const entityType = ROLE_TO_ENTITY[profile.role];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await createEntity({
        entity_type: entityType,
        name,
        location,
        license_number: license,
        total_acres: totalAcres ? parseFloat(totalAcres) : undefined,
        organic_certified: organicCertified,
        gmp_license: gmpLicense,
        accreditation,
      });
      await refreshProfile();
      toast.success('Entity registered on-chain');
    } catch (err: any) {
      toast.error(err.message);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="flex items-center justify-center gap-2 mb-8">
          <Leaf className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold text-foreground">AyurChain</h1>
        </div>
        <div className="bg-card p-8 rounded-xl shadow-card border border-border">
          <div className="flex items-center gap-2 mb-1">
            <Building2 className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-foreground">Register Your {entityLabels[entityType]}</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-6">
            Complete your entity profile before accessing the dashboard.
          </p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                {entityType === 'farm' ? 'Farm Name' : entityType === 'lab' ? 'Lab Name' : entityType === 'transport' ? 'Company Name' : entityType === 'factory' ? 'Factory Name' : 'Agency Name'}
              </Label>
              <Input value={name} onChange={e => setName(e.target.value)} required className="mt-1"
                placeholder={entityType === 'farm' ? 'e.g., GreenLeaf Farms' : entityType === 'lab' ? 'e.g., Vedic Labs' : 'e.g., AyurMeds Mfg'} />
            </div>

            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Location / Address</Label>
              <Input value={location} onChange={e => setLocation(e.target.value)} className="mt-1" placeholder="City, State, Country" />
            </div>

            {entityType === 'farm' && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Total Acres</Label>
                    <Input type="number" value={totalAcres} onChange={e => setTotalAcres(e.target.value)} className="mt-1" placeholder="e.g., 25" />
                  </div>
                  <div className="flex items-end gap-2 pb-1">
                    <input type="checkbox" checked={organicCertified} onChange={e => setOrganicCertified(e.target.checked)}
                      className="h-4 w-4 rounded border-input" id="organic" />
                    <Label htmlFor="organic" className="text-sm text-foreground cursor-pointer">Organic Certified</Label>
                  </div>
                </div>
              </>
            )}

            {entityType === 'lab' && (
              <div>
                <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Accreditation / License No.</Label>
                <Input value={accreditation} onChange={e => setAccreditation(e.target.value)} className="mt-1" placeholder="e.g., NABL-12345" />
              </div>
            )}

            {entityType === 'transport' && (
              <div>
                <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Fleet License / Registration</Label>
                <Input value={license} onChange={e => setLicense(e.target.value)} className="mt-1" placeholder="Transport license number" />
              </div>
            )}

            {entityType === 'factory' && (
              <div>
                <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">GMP License Number</Label>
                <Input value={gmpLicense} onChange={e => setGmpLicense(e.target.value)} className="mt-1" placeholder="e.g., GMP-2025-4567" />
              </div>
            )}

            {entityType === 'certifier' && (
              <div>
                <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Recognized Body (e.g., USDA, AYUSH)</Label>
                <Input value={accreditation} onChange={e => setAccreditation(e.target.value)} className="mt-1" placeholder="e.g., AYUSH" />
              </div>
            )}

            {entityType === 'regulator' && (
              <div>
                <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Authority License</Label>
                <Input value={license} onChange={e => setLicense(e.target.value)} className="mt-1" placeholder="Regulatory authority ID" />
              </div>
            )}

            <Button type="submit" variant="hero" className="w-full" disabled={loading || !name}>
              {loading ? 'Registering...' : 'Register Entity'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
