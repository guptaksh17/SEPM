import { useState, useEffect, useMemo } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { useEntity } from '@/hooks/useEntity';
import { useLedger } from '@/hooks/useLedger';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sprout, Plus } from 'lucide-react';
import { toast } from 'sonner';
import type { Crop, HerbBatch } from '@/types/ledger';

function parseKg(val: string): number {
  const n = parseFloat(val.replace(/[^\d.]/g, ''));
  return isNaN(n) ? 0 : n;
}

export default function FarmerCrops() {
  const { user, profile } = useAuth();
  const { entity, getCrops, addCrop } = useEntity(user?.id, profile?.entity_id);
  const { getBatches } = useLedger();
  const [crops, setCrops] = useState<Crop[]>([]);
  const [batches, setBatches] = useState<HerbBatch[]>([]);
  const [species, setSpecies] = useState('');
  const [plantedDate, setPlantedDate] = useState(new Date().toISOString().split('T')[0]);
  const [expectedYield, setExpectedYield] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    if (entity) getCrops().then(setCrops);
  }, [entity]);

  useEffect(() => {
    if (user) getBatches().then(all => setBatches(all.filter(b => b.farmer_id === user.id)));
  }, [user]);

  const harvestedByCrop = useMemo(() => {
    const map: Record<string, number> = {};
    for (const b of batches) {
      if (b.crop_id) {
        map[b.crop_id] = (map[b.crop_id] || 0) + parseKg(b.quantity);
      }
    }
    return map;
  }, [batches]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await addCrop({ species, planted_date: plantedDate, expected_yield: expectedYield, notes });
      const updated = await getCrops();
      setCrops(updated);
      setSpecies(''); setExpectedYield(''); setNotes('');
      setShowForm(false);
      toast.success('Crop added to master list');
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  return (
    <DashboardLayout title="Crop Master List">
      <div className="max-w-lg mx-auto space-y-6">
        <div className="flex justify-between items-center">
          <p className="text-sm text-muted-foreground">{crops.length} crop(s) registered</p>
          <Button size="sm" onClick={() => setShowForm(!showForm)}>
            <Plus className="h-4 w-4 mr-1" /> Add Crop
          </Button>
        </div>

        {showForm && (
          <form onSubmit={handleAdd} className="bg-card p-5 rounded-xl shadow-card border border-border space-y-4">
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Species / Variety</Label>
              <Input value={species} onChange={e => setSpecies(e.target.value)} required className="mt-1"
                placeholder="e.g., Ashwagandha (Withania somnifera)" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Planted Date</Label>
                <Input type="date" value={plantedDate} onChange={e => setPlantedDate(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Expected Yield (kg)</Label>
                <Input value={expectedYield} onChange={e => setExpectedYield(e.target.value)} className="mt-1" placeholder="e.g., 200 kg" />
              </div>
            </div>
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Notes</Label>
              <Input value={notes} onChange={e => setNotes(e.target.value)} className="mt-1" placeholder="Optional notes" />
            </div>
            <Button type="submit" variant="hero" className="w-full" disabled={loading || !species}>
              {loading ? 'Saving...' : 'Add to Master List'}
            </Button>
          </form>
        )}

        <div className="space-y-2">
          {crops.map(c => {
            const expected = parseKg(c.expected_yield);
            const harvested = harvestedByCrop[c.id] || 0;
            const remaining = expected - harvested;
            const pct = expected > 0 ? Math.min((harvested / expected) * 100, 100) : 0;

            return (
              <div key={c.id} className="bg-card p-4 rounded-lg shadow-sm border border-border">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-2">
                    <Sprout className="h-4 w-4 text-primary" />
                    <p className="font-medium text-foreground text-sm">{c.species}</p>
                  </div>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${c.status === 'active' ? 'bg-secondary/10 text-secondary' : 'bg-muted text-muted-foreground'}`}>
                    {c.status}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">Planted: {c.planted_date}</p>
                {expected > 0 && (
                  <div className="mt-2">
                    <div className="flex justify-between text-xs text-muted-foreground mb-1">
                      <span>Harvested: {harvested.toFixed(1)} kg / {expected} kg</span>
                      <span className={remaining <= 0 ? 'text-destructive font-semibold' : 'text-secondary font-semibold'}>
                        {remaining > 0 ? `${remaining.toFixed(1)} kg left` : 'Fully harvested'}
                      </span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${remaining <= 0 ? 'bg-destructive' : 'bg-secondary'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}
                {c.notes && <p className="text-xs text-muted-foreground mt-1">{c.notes}</p>}
              </div>
            );
          })}
          {crops.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No crops registered yet. Add your first crop above.</p>}
        </div>
      </div>
    </DashboardLayout>
  );
}
