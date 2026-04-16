import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { useEntity } from '@/hooks/useEntity';
import { useLedger } from '@/hooks/useLedger';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Beaker, CheckCircle2, XCircle, Search, MapPin, Image } from 'lucide-react';
import { toast } from 'sonner';
import type { HerbBatch, LedgerEvent } from '@/types/ledger';

export default function InspectorDashboard() {
  const { user, profile } = useAuth();
  const { entity } = useEntity(user?.id, profile?.entity_id);
  const { getBatchByBatchId, appendEvent, updateBatchStatus, getBatchEvents } = useLedger();
  const [batchInput, setBatchInput] = useState('');
  const [selectedBatch, setSelectedBatch] = useState<HerbBatch | null>(null);
  const [batchEvents, setBatchEvents] = useState<LedgerEvent[]>([]);
  const [moisture, setMoisture] = useState('');
  const [pesticide, setPesticide] = useState('');
  const [heavyMetals, setHeavyMetals] = useState('');
  const [dnaBarcodeMatch, setDnaBarcodeMatch] = useState(true);
  const [certHash, setCertHash] = useState('');
  const [loading, setLoading] = useState(false);

  const harvestEvent = batchEvents.find(e => e.event_type === 'HARVEST');
  const ipfsHash = (harvestEvent as any)?.payload?.ipfs_hash || (selectedBatch as any)?.ipfs_hash || '';
  const blockchainTxHash = harvestEvent?.immutable_hash || (selectedBatch as any)?.blockchain_tx_hash || '';

  const pullBatch = async () => {
    const id = batchInput.trim();
    if (!id) return;
    const batch = await getBatchByBatchId(id);
    if (batch) {
      setSelectedBatch(batch);
      const events = await getBatchEvents(id);
      setBatchEvents(events);
    } else {
      toast.error('Batch not found in the network');
    }
  };

  const submitQA = async (result: 'approved' | 'rejected') => {
    if (!user || !selectedBatch || !entity) return;
    setLoading(true);
    try {
      await appendEvent({
        batch_id: selectedBatch.batch_id,
        user_id: user.id,
        event_type: 'QA_TEST',
        payload: {
          description: `QA ${result}: Moisture ${moisture}%, Pesticide ${pesticide}%, Heavy Metals ${heavyMetals}%`,
          moisture_level: moisture,
          pesticide_level: pesticide,
          heavy_metals: heavyMetals,
          dna_barcode_match: dnaBarcodeMatch,
          cert_hash: certHash,
          result,
          facility_id: entity.id,
          facility_name: entity.name,
          accreditation: entity.accreditation,
        },
      });
      await updateBatchStatus(selectedBatch.batch_id, result);
      toast.success(`Block confirmed: Batch ${result}`);
      setSelectedBatch(null);
      setBatchInput('');
      setMoisture(''); setPesticide(''); setHeavyMetals(''); setCertHash('');
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  return (
    <DashboardLayout title="View Batch">
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-6">
          {entity && (
            <div className="bg-card p-4 rounded-xl border border-border">
              <p className="text-sm font-semibold text-foreground">{entity.name}</p>
              <p className="text-xs text-muted-foreground">Accreditation: {entity.accreditation || 'N/A'} · {entity.location}</p>
            </div>
          )}

          <div className="bg-card p-5 rounded-xl shadow-card border border-border">
            <div className="flex items-center gap-2 mb-4">
              <Search className="h-5 w-5 text-primary" />
              <h3 className="font-semibold text-foreground">View Batch</h3>
            </div>
            <p className="text-xs text-muted-foreground mb-3">Enter the farmer's Batch ID to retrieve harvest data for inspection.</p>
            <div className="flex gap-2">
              <Input placeholder="Enter Batch ID (e.g., AYR-...)" value={batchInput}
                onChange={e => setBatchInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && pullBatch()} />
              <Button onClick={pullBatch}>Retrieve</Button>
            </div>
          </div>

          {selectedBatch && (
            <div className="bg-card p-5 rounded-xl shadow-card border border-border space-y-3">
              <h4 className="font-semibold text-foreground">{selectedBatch.herb_name}</h4>
              <p className="text-xs text-muted-foreground font-mono">{selectedBatch.batch_id}</p>
              <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                <span>Qty: {selectedBatch.quantity}</span>
                <span>Harvest: {selectedBatch.harvest_date}</span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {selectedBatch.gps_lat ? `${selectedBatch.gps_lat}, ${selectedBatch.gps_lng}` : 'N/A'}
                </span>
                <span>Status: {selectedBatch.status}</span>
              </div>
              {(ipfsHash || blockchainTxHash) && (
                <div className="text-xs text-muted-foreground break-all">
                  {ipfsHash && (
                    <p>
                      IPFS: <a className="underline" href={`https://ipfs.io/ipfs/${ipfsHash}`} target="_blank" rel="noreferrer">{ipfsHash}</a>
                    </p>
                  )}
                  {blockchainTxHash && <p>Blockchain Hash: {blockchainTxHash}</p>}
                </div>
              )}
              {batchEvents.length > 0 && (
                <div className="border-t border-border pt-2 mt-2">
                  <p className="text-xs font-semibold text-muted-foreground mb-1">Ledger History ({batchEvents.length} events)</p>
                  {batchEvents.map(e => (
                    <p key={e.id} className="text-xs text-muted-foreground">• {e.event_type}: {e.payload?.description}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {selectedBatch && (
          <div className="bg-card p-6 rounded-xl shadow-card border border-border space-y-4">
            <div className="flex items-center gap-2">
              <Beaker className="h-5 w-5 text-primary" />
              <h3 className="font-semibold text-foreground">Lab Results</h3>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Moisture %</Label>
                <Input type="number" step="0.01" value={moisture} onChange={e => setMoisture(e.target.value)} className="mt-1" placeholder="e.g., 12.5" />
              </div>
              <div>
                <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Pesticide %</Label>
                <Input type="number" step="0.001" value={pesticide} onChange={e => setPesticide(e.target.value)} className="mt-1" placeholder="e.g., 0.00" />
              </div>
              <div>
                <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Heavy Metals %</Label>
                <Input type="number" step="0.001" value={heavyMetals} onChange={e => setHeavyMetals(e.target.value)} className="mt-1" placeholder="e.g., 0.01" />
              </div>
              <div className="flex items-end gap-2 pb-1">
                <input type="checkbox" checked={dnaBarcodeMatch} onChange={e => setDnaBarcodeMatch(e.target.checked)}
                  className="h-4 w-4 rounded border-input" id="dna" />
                <Label htmlFor="dna" className="text-sm text-foreground cursor-pointer">DNA Barcode Match</Label>
              </div>
            </div>
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Lab Certificate Hash</Label>
              <Input value={certHash} onChange={e => setCertHash(e.target.value)} className="mt-1" placeholder="IPFS or document hash" />
            </div>
            <div className="flex gap-3">
              <Button className="flex-1" onClick={() => submitQA('approved')} disabled={loading}>
                <CheckCircle2 className="h-4 w-4 mr-1" /> Approve
              </Button>
              <Button variant="destructive" className="flex-1" onClick={() => submitQA('rejected')} disabled={loading}>
                <XCircle className="h-4 w-4 mr-1" /> Reject
              </Button>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
