import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLedger } from '@/hooks/useLedger';
import { TraceabilityTimeline } from '@/components/TraceabilityTimeline';
import { Button } from '@/components/ui/button';
import { Leaf, ArrowLeft, Shield, Award } from 'lucide-react';
import { motion } from 'framer-motion';
import type { HerbBatch, LedgerEvent, Certificate } from '@/types/ledger';
import { supabase } from '@/integrations/supabase/client';

export default function ConsumerView() {
  const { batchId } = useParams<{ batchId: string }>();
  const navigate = useNavigate();
  const { getBatchEvents } = useLedger();
  const [events, setEvents] = useState<LedgerEvent[]>([]);
  const [batch, setBatch] = useState<HerbBatch | null>(null);
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!batchId) return;
    const load = async () => {
      try {
        const { data: batchData } = await supabase
          .from('herb_batches')
          .select('*')
          .eq('batch_id', batchId)
          .single();
        if (!batchData) { setError('Batch not found'); setLoading(false); return; }
        setBatch(batchData as unknown as HerbBatch);

        const evts = await getBatchEvents(batchId);
        setEvents(evts);

        const { data: certData } = await supabase
          .from('certificates')
          .select('*')
          .eq('target_id', batchId);
        setCerts((certData || []) as unknown as Certificate[]);
      } catch {
        setError('Failed to load batch data');
      }
      setLoading(false);
    };
    load();
  }, [batchId]);

  const isRejected = batch?.status === 'rejected' || events.some(e => e.payload?.result === 'rejected');
  const validCerts = certs.filter(c => c.status === 'valid' && new Date(c.expiry_date) > new Date());

  if (loading) return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-muted-foreground text-sm">Loading ledger data...</div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container flex h-14 items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Leaf className="h-5 w-5 text-primary" />
          <span className="font-bold text-foreground">AyurChain</span>
        </div>
      </nav>

      <div className="container py-8 max-w-2xl">
        {error ? (
          <div className="text-center py-20">
            <Shield className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-bold text-foreground mb-2">Batch Not Found</h2>
            <p className="text-muted-foreground mb-4">No ledger entry exists for "{batchId}"</p>
            <Button onClick={() => navigate('/')}>Back to Scanner</Button>
          </div>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-2">
                <h2 className="text-xl font-bold text-foreground">{batch?.herb_name}</h2>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                  isRejected ? 'bg-destructive/10 text-destructive' : 'bg-secondary/10 text-secondary'
                }`}>
                  {batch?.status?.toUpperCase()}
                </span>
              </div>
              <p className="text-sm text-muted-foreground font-mono">Batch: {batchId}</p>
              <p className="text-sm text-muted-foreground">Quantity: {batch?.quantity} · Harvested: {batch?.harvest_date}</p>
            </div>

            {validCerts.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-6">
                {validCerts.map(c => (
                  <span key={c.id} className="inline-flex items-center gap-1 text-xs font-medium bg-secondary/10 text-secondary px-3 py-1 rounded-full">
                    <Award className="h-3 w-3" /> {c.cert_type}
                  </span>
                ))}
              </div>
            )}

            <h3 className="text-lg font-semibold text-foreground mb-4">Chain of Custody</h3>
            {events.length > 0 ? (
              <TraceabilityTimeline events={events} rejected={isRejected} />
            ) : (
              <p className="text-muted-foreground text-sm">No events recorded for this batch.</p>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}
