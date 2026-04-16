import { useState, useEffect, useRef } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useLedger } from '@/hooks/useLedger';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FileText, Filter, Printer, ArrowRight } from 'lucide-react';
import type { HerbBatch, LedgerEvent, Entity, BatchCustody } from '@/types/ledger';
import { supabase } from '@/integrations/supabase/client';
import { TraceabilityTimeline } from '@/components/TraceabilityTimeline';

export default function RegulatorDashboard() {
  const { getBatches, getBatchEvents, getCustodyHistory } = useLedger();
  const [batches, setBatches] = useState<HerbBatch[]>([]);
  const [filtered, setFiltered] = useState<HerbBatch[]>([]);
  const [searchHerb, setSearchHerb] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedBatch, setSelectedBatch] = useState<HerbBatch | null>(null);
  const [events, setEvents] = useState<LedgerEvent[]>([]);
  const [custodyChain, setCustodyChain] = useState<BatchCustody[]>([]);
  const [entities, setEntities] = useState<Record<string, Entity>>({});
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => { getBatches().then(b => { setBatches(b); setFiltered(b); }); }, []);

  useEffect(() => {
    let result = batches;
    if (searchHerb) result = result.filter(b => b.herb_name.toLowerCase().includes(searchHerb.toLowerCase()) || b.batch_id.toLowerCase().includes(searchHerb.toLowerCase()));
    if (dateFrom) result = result.filter(b => b.harvest_date >= dateFrom);
    if (dateTo) result = result.filter(b => b.harvest_date <= dateTo);
    setFiltered(result);
  }, [searchHerb, dateFrom, dateTo, batches]);

  const viewBatch = async (batch: HerbBatch) => {
    setSelectedBatch(batch);
    const [evts, custody] = await Promise.all([
      getBatchEvents(batch.batch_id),
      getCustodyHistory(batch.batch_id),
    ]);
    setEvents(evts);
    setCustodyChain(custody);

    // Load entity details from events and custody
    const entityIds = new Set<string>();
    evts.forEach(e => {
      if (e.payload?.entity_id) entityIds.add(e.payload.entity_id);
      if (e.payload?.facility_id) entityIds.add(e.payload.facility_id);
      if (e.payload?.transport_entity_id) entityIds.add(e.payload.transport_entity_id);
      if (e.payload?.factory_id) entityIds.add(e.payload.factory_id);
    });
    custody.forEach(c => entityIds.add(c.entity_id));
    if (batch.entity_id) entityIds.add(batch.entity_id);

    const ids = [...entityIds];
    if (ids.length > 0) {
      const { data } = await supabase.from('entities').select('*').in('id', ids);
      const map: Record<string, Entity> = {};
      (data || []).forEach((e: any) => { map[e.id] = e as Entity; });
      setEntities(map);
    }
  };

  const printReport = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow || !selectedBatch) return;
    printWindow.document.write(`<html><head><title>AyurChain Report - ${selectedBatch.batch_id}</title><style>body{font-family:system-ui;padding:2rem;} h1{font-size:1.5rem;} .event{border:1px solid #ddd;padding:1rem;margin:0.5rem 0;border-radius:8px;} .meta{color:#666;font-size:0.8rem;} .chain{display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;margin:1rem 0;} .node{padding:0.5rem 1rem;border:1px solid #ccc;border-radius:8px;font-size:0.9rem;}</style></head><body>`);
    printWindow.document.write(`<h1>AyurChain Audit Report</h1>`);
    printWindow.document.write(`<p><strong>Batch:</strong> ${selectedBatch.batch_id}</p>`);
    printWindow.document.write(`<p><strong>Herb:</strong> ${selectedBatch.herb_name} | <strong>Status:</strong> ${selectedBatch.status} | <strong>Qty:</strong> ${selectedBatch.quantity}</p>`);
    printWindow.document.write(`<h2>Traceability Chain</h2><div class="chain">`);
    events.forEach((e, i) => {
      const name = e.payload?.facility_name || e.payload?.transport_entity_name || e.payload?.factory_name || e.event_type;
      printWindow.document.write(`<div class="node">${name}</div>`);
      if (i < events.length - 1) printWindow.document.write(`<span>→</span>`);
    });
    printWindow.document.write(`</div><h2>Ledger Events</h2>`);
    events.forEach(e => {
      printWindow.document.write(`<div class="event"><strong>${e.event_type}</strong><br/>${e.payload?.description || ''}<br/><span class="meta">Hash: ${e.immutable_hash.substring(0, 16)}... | ${new Date(e.timestamp).toLocaleString()}</span></div>`);
    });
    printWindow.document.write(`<hr/><p class="meta">Generated ${new Date().toLocaleString()} by AyurChain Regulatory Portal</p></body></html>`);
    printWindow.document.close();
    printWindow.print();
  };

  // Build traceability graph from events
  const traceChain = events.map(e => ({
    type: e.event_type,
    name: e.payload?.facility_name || e.payload?.transport_entity_name || e.payload?.factory_name || e.event_type,
    entityId: e.payload?.entity_id || e.payload?.facility_id || e.payload?.transport_entity_id || e.payload?.factory_id,
  }));

  const harvestEvent = events.find(e => e.event_type === 'HARVEST');
  const ipfsHash = (harvestEvent as any)?.payload?.ipfs_hash || (selectedBatch as any)?.ipfs_hash || '';
  const blockchainTxHash = harvestEvent?.immutable_hash || (selectedBatch as any)?.blockchain_tx_hash || '';
  const ipfsLink = ipfsHash ? `https://ipfs.io/ipfs/${ipfsHash}` : '';

  return (
    <DashboardLayout title="Regulatory Audit Portal">
      <div className="space-y-6">
        <div className="bg-card p-4 rounded-xl shadow-card border border-border">
          <div className="flex items-center gap-2 mb-3">
            <Filter className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Filters</h3>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Search (Herb or Batch ID)</Label>
              <Input value={searchHerb} onChange={e => setSearchHerb(e.target.value)} placeholder="Search..." className="mt-1" />
            </div>
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Date From</Label>
              <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Date To</Label>
              <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="mt-1" />
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <div>
            <h3 className="text-sm font-bold text-foreground mb-3">All Batches ({filtered.length})</h3>
            <div className="space-y-2 max-h-[60vh] overflow-y-auto">
              {filtered.map(b => (
                <button key={b.id} onClick={() => viewBatch(b)}
                  className={`w-full bg-card p-4 rounded-lg shadow-sm border text-left transition-colors ${selectedBatch?.id === b.id ? 'border-primary' : 'border-border hover:border-primary/30'}`}>
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-medium text-foreground text-sm">{b.herb_name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{b.batch_id}</p>
                    </div>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      b.status === 'rejected' ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground'
                    }`}>{b.status}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{b.quantity} · {b.harvest_date}</p>
                </button>
              ))}
            </div>
          </div>

          {selectedBatch && (
            <div ref={reportRef} className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-bold text-foreground">Batch Report</h3>
                <Button variant="outline" size="sm" onClick={printReport}>
                  <Printer className="h-4 w-4 mr-1" /> Generate Report
                </Button>
              </div>
              <div className="bg-card p-4 rounded-xl shadow-card border border-border">
                <p className="font-semibold text-foreground">{selectedBatch.herb_name}</p>
                <p className="text-xs text-muted-foreground font-mono">{selectedBatch.batch_id}</p>
                <div className="grid grid-cols-2 gap-2 mt-2 text-xs text-muted-foreground">
                  <span>Qty: {selectedBatch.quantity}</span>
                  <span>Status: {selectedBatch.status}</span>
                  <span>Harvest: {selectedBatch.harvest_date}</span>
                  <span>GPS: {selectedBatch.gps_lat ? `${selectedBatch.gps_lat}, ${selectedBatch.gps_lng}` : 'N/A'}</span>
                </div>
                {(ipfsHash || blockchainTxHash) && (
                  <div className="mt-3 text-xs text-muted-foreground space-y-1">
                    {ipfsHash && (
                      <p className="break-all">
                        IPFS: <a className="underline" href={ipfsLink} target="_blank" rel="noreferrer">{ipfsHash}</a>
                      </p>
                    )}
                    {blockchainTxHash && (
                      <p className="break-all">
                        Blockchain Hash: {blockchainTxHash}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Traceability Graph */}
              {traceChain.length > 0 && (
                <div className="bg-card p-4 rounded-xl shadow-card border border-border">
                  <h4 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">Traceability Graph</h4>
                  <div className="flex items-center gap-2 flex-wrap">
                    {traceChain.map((node, i) => {
                      const ent = node.entityId ? entities[node.entityId] : null;
                      return (
                        <div key={i} className="flex items-center gap-2">
                          <div className="bg-primary/5 border border-primary/20 px-3 py-2 rounded-lg text-center">
                            <p className="text-xs font-medium text-foreground">{ent?.name || node.name}</p>
                            <p className="text-[10px] text-muted-foreground capitalize">{ent?.entity_type || node.type.replace('_', ' ')}</p>
                          </div>
                          {i < traceChain.length - 1 && <ArrowRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {events.length > 0 ? (
                <TraceabilityTimeline events={events} rejected={selectedBatch.status === 'rejected'} />
              ) : (
                <p className="text-sm text-muted-foreground">No events recorded.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
