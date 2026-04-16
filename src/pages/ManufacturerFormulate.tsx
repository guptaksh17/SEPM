import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { useEntity } from '@/hooks/useEntity';
import { useLedger } from '@/hooks/useLedger';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Package, Search } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { HerbBatch, FinishedProduct, FacilityInventory } from '@/types/ledger';
import { generateBatchId } from '@/lib/hash';
import { motion } from 'framer-motion';

export default function ManufacturerFormulate() {
  const { user, profile } = useAuth();
  const { entity } = useEntity(user?.id, profile?.entity_id);
  const { appendEvent, getInventory, getBatchByBatchId } = useLedger();
  const [inventory, setInventory] = useState<FacilityInventory[]>([]);
  const [batchDetails, setBatchDetails] = useState<Record<string, HerbBatch>>({});
  const [products, setProducts] = useState<FinishedProduct[]>([]);
  const [productName, setProductName] = useState('');
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [recallSearch, setRecallSearch] = useState('');
  const [recallResults, setRecallResults] = useState<FinishedProduct[]>([]);

  useEffect(() => {
    if (entity) {
      getInventory(entity.id).then(async inv => {
        setInventory(inv.filter(i => i.status !== 'rejected'));
        const details: Record<string, HerbBatch> = {};
        for (const item of inv) {
          const batch = await getBatchByBatchId(item.batch_id);
          if (batch) details[item.batch_id] = batch;
        }
        setBatchDetails(details);
      });
    }
    supabase.from('finished_products').select('*').order('created_at', { ascending: false }).then(({ data }) => {
      setProducts((data || []) as unknown as FinishedProduct[]);
    });
  }, [entity]);

  const toggleBatch = (batchId: string) => {
    setSelectedBatchIds(prev => prev.includes(batchId) ? prev.filter(id => id !== batchId) : [...prev, batchId]);
  };

  const createProduct = async () => {
    if (!user || !productName || selectedBatchIds.length === 0) return;
    setLoading(true);
    try {
      const productBatchId = generateBatchId();
      await supabase.from('finished_products').insert({
        product_batch_id: productBatchId,
        product_name: productName,
        manufacturer_id: user.id,
        source_batch_ids: selectedBatchIds,
      } as any);

      for (const bid of selectedBatchIds) {
        await appendEvent({
          batch_id: bid,
          user_id: user.id,
          event_type: 'FORMULATION',
          payload: {
            description: `Formulated into ${productName}`,
            product_batch_id: productBatchId,
            factory_id: entity?.id,
            factory_name: entity?.name,
          },
        });
      }

      toast.success(`Block confirmed: ${productBatchId}`);
      setProductName('');
      setSelectedBatchIds([]);
      supabase.from('finished_products').select('*').order('created_at', { ascending: false }).then(({ data }) => {
        setProducts((data || []) as unknown as FinishedProduct[]);
      });
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  const recallTrace = () => {
    const results = products.filter(p => p.source_batch_ids.includes(recallSearch.trim()));
    setRecallResults(results);
    if (results.length === 0) toast.info('No products found containing this batch');
  };

  return (
    <DashboardLayout title="Production Engine">
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-6">
          <div className="bg-card p-6 rounded-xl shadow-card border border-border space-y-4">
            <div className="flex items-center gap-2">
              <Package className="h-5 w-5 text-primary" />
              <h3 className="font-semibold text-foreground">New Finished Product</h3>
            </div>
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Product Name</Label>
              <Input value={productName} onChange={e => setProductName(e.target.value)} placeholder="e.g., Chyawanprash Immunity Blend" className="mt-1" />
            </div>
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2 block">Select from Inbound Inventory</Label>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {inventory.map(item => {
                  const batch = batchDetails[item.batch_id];
                  return (
                    <button key={item.id} onClick={() => toggleBatch(item.batch_id)}
                      className={`w-full p-3 rounded-lg border text-left text-sm transition-colors ${selectedBatchIds.includes(item.batch_id) ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/30'}`}>
                      <span className="font-medium text-foreground">{batch?.herb_name || 'Loading...'}</span>
                      <span className="text-xs text-muted-foreground ml-2 font-mono">{item.batch_id}</span>
                    </button>
                  );
                })}
                {inventory.length === 0 && <p className="text-sm text-muted-foreground">No verified inventory. Receive batches first.</p>}
              </div>
            </div>
            <Button variant="hero" className="w-full" onClick={createProduct} disabled={loading || !productName || selectedBatchIds.length === 0}>
              {loading ? 'Hashing...' : 'Create Formulation'}
            </Button>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-card p-6 rounded-xl shadow-card border border-border space-y-4">
            <div className="flex items-center gap-2">
              <Search className="h-5 w-5 text-primary" />
              <h3 className="font-semibold text-foreground">Recall Trace</h3>
            </div>
            <div className="flex gap-2">
              <Input placeholder="Enter raw Herb Batch ID" value={recallSearch} onChange={e => setRecallSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && recallTrace()} />
              <Button onClick={recallTrace}>Trace</Button>
            </div>
            {recallResults.length > 0 && (
              <div className="space-y-2">
                {recallResults.map((p, i) => (
                  <motion.div key={p.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                    className="p-3 rounded-lg border border-border bg-background">
                    <p className="font-medium text-foreground text-sm">{p.product_name}</p>
                    <p className="text-xs text-muted-foreground font-mono">{p.product_batch_id}</p>
                  </motion.div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-sm font-bold text-foreground mb-3">Recent Products</h3>
            <div className="space-y-2">
              {products.slice(0, 5).map(p => (
                <div key={p.id} className="bg-card p-3 rounded-lg shadow-sm border border-border">
                  <p className="text-sm font-medium text-foreground">{p.product_name}</p>
                  <p className="text-xs text-muted-foreground font-mono">{p.product_batch_id}</p>
                  <p className="text-xs text-muted-foreground">{p.source_batch_ids.length} source batches</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
