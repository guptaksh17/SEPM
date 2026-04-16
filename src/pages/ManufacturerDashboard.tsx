import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { useEntity } from '@/hooks/useEntity';
import { useLedger } from '@/hooks/useLedger';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Package, Search, ArrowDownToLine, CheckCircle2, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { HerbBatch, FinishedProduct, FacilityInventory, LedgerEvent } from '@/types/ledger';
import { generateBatchId } from '@/lib/hash';
import { motion } from 'framer-motion';

export default function ManufacturerDashboard() {
  const { user, profile } = useAuth();
  const { entity } = useEntity(user?.id, profile?.entity_id);
  const { getBatchByBatchId, appendEvent, getInventory, receiveToInventory, updateInventoryStatus, updateBatchHolder, getBatchEvents } = useLedger();
  const [inventory, setInventory] = useState<FacilityInventory[]>([]);
  const [batchDetails, setBatchDetails] = useState<Record<string, HerbBatch>>({});
  const [receiveInput, setReceiveInput] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (entity) loadInventory();
  }, [entity]);

  const loadInventory = async () => {
    if (!entity) return;
    const inv = await getInventory(entity.id);
    setInventory(inv);
    // Load batch details
    const details: Record<string, HerbBatch> = {};
    for (const item of inv) {
      const batch = await getBatchByBatchId(item.batch_id);
      if (batch) details[item.batch_id] = batch;
    }
    setBatchDetails(details);
  };

  const handleReceive = async () => {
    if (!user || !entity) return;
    const id = receiveInput.trim();
    if (!id) return;
    setLoading(true);
    try {
      const batch = await getBatchByBatchId(id);
      if (!batch) { toast.error('Batch not found'); setLoading(false); return; }
      // Check batch has been approved
      const events = await getBatchEvents(id);
      const qaEvents = events.filter(e => e.event_type === 'QA_TEST');
      const lastQA = qaEvents[qaEvents.length - 1];
      if (!lastQA || lastQA.payload?.result !== 'approved') {
        toast.error('Batch has not passed QA inspection');
        setLoading(false);
        return;
      }
      await receiveToInventory({ entity_id: entity.id, batch_id: id, user_id: user.id });
      await updateBatchHolder(id, entity.id);
      await appendEvent({
        batch_id: id,
        user_id: user.id,
        event_type: 'RECEIVE',
        payload: {
          description: `Received at ${entity.name}`,
          facility_id: entity.id,
          facility_name: entity.name,
        },
      });
      toast.success('Batch received into inventory');
      setReceiveInput('');
      await loadInventory();
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  return (
    <DashboardLayout title="Inbound Inventory">
      <div className="max-w-2xl mx-auto space-y-6">
        {entity && (
          <div className="bg-card p-4 rounded-xl border border-border">
            <p className="text-sm font-semibold text-foreground">{entity.name}</p>
            <p className="text-xs text-muted-foreground">GMP License: {entity.gmp_license || 'N/A'} · {entity.location}</p>
          </div>
        )}

        <div className="bg-card p-5 rounded-xl shadow-card border border-border">
          <div className="flex items-center gap-2 mb-4">
            <ArrowDownToLine className="h-5 w-5 text-primary" />
            <h3 className="font-semibold text-foreground">Receive Batch</h3>
          </div>
          <p className="text-xs text-muted-foreground mb-3">Enter a BatchID to receive verified herbs into your factory inventory.</p>
          <div className="flex gap-2">
            <Input placeholder="Enter Batch ID" value={receiveInput}
              onChange={e => setReceiveInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleReceive()} />
            <Button onClick={handleReceive} disabled={loading}>Receive</Button>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-bold text-foreground mb-3">Inventory ({inventory.length})</h3>
          <div className="space-y-2">
            {inventory.map(item => {
              const batch = batchDetails[item.batch_id];
              return (
                <div key={item.id} className="bg-card p-4 rounded-lg shadow-sm border border-border">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-medium text-foreground text-sm">{batch?.herb_name || 'Loading...'}</p>
                      <p className="text-xs text-muted-foreground font-mono">{item.batch_id}</p>
                      {batch && <p className="text-xs text-muted-foreground">Qty: {batch.quantity} · Harvest: {batch.harvest_date}</p>}
                    </div>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      item.status === 'accepted' ? 'bg-secondary/10 text-secondary' :
                      item.status === 'rejected' ? 'bg-destructive/10 text-destructive' :
                      'bg-muted text-muted-foreground'
                    }`}>{item.status}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Received: {new Date(item.received_at).toLocaleString()}</p>
                </div>
              );
            })}
            {inventory.length === 0 && <p className="text-sm text-muted-foreground">No items in inventory. Use "Receive Batch" to pull verified herbs.</p>}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
