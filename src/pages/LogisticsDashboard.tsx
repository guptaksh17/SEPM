import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { useEntity } from '@/hooks/useEntity';
import { useLedger } from '@/hooks/useLedger';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowDownToLine, ArrowUpFromLine, ScanLine, Truck, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import type { HerbBatch, BatchCustody } from '@/types/ledger';

export default function LogisticsDashboard() {
  const { user, profile } = useAuth();
  const { entity } = useEntity(user?.id, profile?.entity_id);
  const { getBatchByBatchId, appendEvent, updateBatchStatus, updateBatchHolder, logCustody, getCustodyHistory } = useLedger();
  const [batchInput, setBatchInput] = useState('');
  const [selectedBatch, setSelectedBatch] = useState<HerbBatch | null>(null);
  const [custodyHistory, setCustodyHistory] = useState<BatchCustody[]>([]);
  const [loading, setLoading] = useState(false);

  const scanBatch = async () => {
    const id = batchInput.trim();
    if (!id) return;
    const batch = await getBatchByBatchId(id);
    if (batch) {
      setSelectedBatch(batch);
      const history = await getCustodyHistory(id);
      setCustodyHistory(history);
    } else {
      toast.error('Batch not found');
    }
  };

  const getLocation = async (): Promise<string> => {
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject));
      return `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`;
    } catch { return 'Location unavailable'; }
  };

  const handlePickup = async () => {
    if (!user || !selectedBatch || !entity) return;
    setLoading(true);
    try {
      const loc = await getLocation();
      await logCustody({
        batch_id: selectedBatch.batch_id,
        entity_id: entity.id,
        custody_type: 'pickup',
        location: loc,
        user_id: user.id,
      });
      await appendEvent({
        batch_id: selectedBatch.batch_id,
        user_id: user.id,
        event_type: 'PICKUP',
        payload: {
          description: `Picked up by ${entity.name}`,
          location: loc,
          transport_entity_id: entity.id,
          transport_entity_name: entity.name,
        },
      });
      await updateBatchHolder(selectedBatch.batch_id, entity.id);
      await updateBatchStatus(selectedBatch.batch_id, 'in_transit');
      toast.success('Block confirmed: Pickup recorded');
      setSelectedBatch(null);
      setBatchInput('');
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  const handleDropoff = async () => {
    if (!user || !selectedBatch || !entity) return;
    setLoading(true);
    try {
      const loc = await getLocation();
      await logCustody({
        batch_id: selectedBatch.batch_id,
        entity_id: entity.id,
        custody_type: 'dropoff',
        location: loc,
        user_id: user.id,
      });
      await appendEvent({
        batch_id: selectedBatch.batch_id,
        user_id: user.id,
        event_type: 'DROPOFF',
        payload: {
          description: `Dropped off by ${entity.name}`,
          location: loc,
          transport_entity_id: entity.id,
          transport_entity_name: entity.name,
        },
      });
      // Don't clear holder here — the receiving entity claims it
      toast.success('Block confirmed: Dropoff recorded');
      setSelectedBatch(null);
      setBatchInput('');
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  // Determine if this entity currently holds the batch
  const isCurrentHolder = selectedBatch?.current_holder_entity_id === entity?.id;
  const lastCustody = custodyHistory[custodyHistory.length - 1];
  const canPickup = !isCurrentHolder;
  const canDropoff = isCurrentHolder || (lastCustody?.entity_id === entity?.id && lastCustody?.custody_type === 'pickup');

  return (
    <DashboardLayout title="Chain of Custody">
      <div className="max-w-md mx-auto space-y-6">
        {entity && (
          <div className="bg-card p-4 rounded-xl border border-border">
            <p className="text-sm font-semibold text-foreground">{entity.name}</p>
            <p className="text-xs text-muted-foreground">Fleet License: {entity.license_number || 'N/A'} · {entity.location}</p>
          </div>
        )}

        <div className="bg-card p-5 rounded-xl shadow-card border border-border">
          <div className="flex items-center gap-2 mb-4">
            <ScanLine className="h-5 w-5 text-primary" />
            <h3 className="font-semibold text-foreground">Scan Batch</h3>
          </div>
          <div className="flex gap-2">
            <Input placeholder="Enter or scan Batch ID" value={batchInput}
              onChange={e => setBatchInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && scanBatch()} />
            <Button onClick={scanBatch}>Scan</Button>
          </div>
        </div>

        {selectedBatch && (
          <div className="bg-card p-5 rounded-xl shadow-card border border-border space-y-4">
            <div>
              <h3 className="font-semibold text-foreground">{selectedBatch.herb_name}</h3>
              <p className="text-xs text-muted-foreground font-mono">{selectedBatch.batch_id}</p>
              <p className="text-sm text-muted-foreground">Qty: {selectedBatch.quantity} · Status: {selectedBatch.status}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button variant="hero" className="w-full" onClick={handlePickup} disabled={loading || !canPickup}>
                <ArrowDownToLine className="h-4 w-4 mr-2" />
                {loading ? 'Hashing...' : 'Pick Up'}
              </Button>
              <Button variant="outline" className="w-full border-primary text-primary hover:bg-primary/5"
                onClick={handleDropoff} disabled={loading || !canDropoff}>
                <ArrowUpFromLine className="h-4 w-4 mr-2" />
                {loading ? 'Hashing...' : 'Drop Off'}
              </Button>
            </div>

            {custodyHistory.length > 0 && (
              <div className="border-t border-border pt-3">
                <p className="text-xs font-semibold text-muted-foreground mb-2">Custody Log</p>
                {custodyHistory.map(c => (
                  <div key={c.id} className="flex items-center gap-2 text-xs text-muted-foreground py-1">
                    {c.custody_type === 'pickup' ? <ArrowDownToLine className="h-3 w-3 text-secondary" /> : <ArrowUpFromLine className="h-3 w-3 text-accent" />}
                    <span className="capitalize font-medium">{c.custody_type}</span>
                    <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{c.location}</span>
                    <span className="ml-auto">{new Date(c.created_at).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
