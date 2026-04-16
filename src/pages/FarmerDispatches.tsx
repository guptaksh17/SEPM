import { useState, useEffect, useMemo, useCallback } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { useLedger } from '@/hooks/useLedger';
import { supabase } from '@/integrations/supabase/client';
import { useEntity } from '@/hooks/useEntity';
import { Truck, ArrowRight, ClipboardCheck, Wifi, WifiOff, ShieldAlert, Download, Cpu } from 'lucide-react';
import type { HerbBatch, Entity, LedgerEvent } from '@/types/ledger';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

type LifecycleType =
  | 'Planting'
  | 'Growth Stage Update'
  | 'Fertilizer Application'
  | 'Irrigation'
  | 'Pesticide Treatment';

type LifecyclePayload = {
  lifecycle_event_type: LifecycleType;
  date: string;
  actor_name?: string;
  field_location?: string;
  notes?: string;
  seed_quantity?: string;
  growth_stage?: string;
  fertilizer_type?: string;
  application_method?: string;
  quantity_kg?: string;
  water_source?: string;
  volume_liters?: string;
  irrigation_method?: string;
  chemical_name?: string;
  dosage?: string;
  justification?: string;
  requires_review?: boolean;
  iot_auto_generated?: boolean;
  iot_device_id?: string;
  iot_sensor_type?: string;
  iot_sensor_value?: string;
  iot_sensor_unit?: string;
  iot_timestamp?: string;
};

const REQUIRED_STAGES: LifecycleType[] = [
  'Planting',
  'Growth Stage Update',
  'Fertilizer Application',
  'Irrigation',
];

type OfflineLifecycleRequest = {
  batch_id: string;
  user_id: string;
  event_type: 'TRANSIT';
  payload: Record<string, unknown>;
};

const getErrorMessage = (err: unknown, fallback: string): string => {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
};

export default function FarmerDispatches() {
  const { user, profile } = useAuth();
  const { entity } = useEntity(user?.id, profile?.entity_id);
  const { getBatches, getBatchEvents, appendEvent, updateBatchStatus } = useLedger();
  const [batches, setBatches] = useState<HerbBatch[]>([]);
  const [entities, setEntities] = useState<Record<string, Entity>>({});
  const [selectedBatch, setSelectedBatch] = useState<HerbBatch | null>(null);
  const [events, setEvents] = useState<LedgerEvent[]>([]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [queue, setQueue] = useState<OfflineLifecycleRequest[]>(() => {
    const saved = localStorage.getItem('ayurchain_lifecycle_offline');
    return saved ? (JSON.parse(saved) as OfflineLifecycleRequest[]) : [];
  });
  const [loading, setLoading] = useState(false);

  const [eventType, setEventType] = useState<LifecycleType>('Planting');
  const [eventDate, setEventDate] = useState(new Date().toISOString().split('T')[0]);
  const [fieldLocation, setFieldLocation] = useState('');
  const [seedQuantity, setSeedQuantity] = useState('');
  const [growthStage, setGrowthStage] = useState('');
  const [fertilizerType, setFertilizerType] = useState('');
  const [quantityKg, setQuantityKg] = useState('');
  const [applicationMethod, setApplicationMethod] = useState('');
  const [waterSource, setWaterSource] = useState('');
  const [volumeLiters, setVolumeLiters] = useState('');
  const [irrigationMethod, setIrrigationMethod] = useState('');
  const [chemicalName, setChemicalName] = useState('');
  const [dosage, setDosage] = useState('');
  const [justification, setJustification] = useState('');
  const [notes, setNotes] = useState('');

  const [iotDeviceId, setIotDeviceId] = useState('');
  const [iotSensorType, setIotSensorType] = useState('soil_moisture');
  const [iotValue, setIotValue] = useState('');
  const [iotUnit, setIotUnit] = useState('%');
  const [iotTimestamp, setIotTimestamp] = useState(new Date().toISOString());

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const loadMyBatches = useCallback(async () => {
    if (!user) return;
    const all = await getBatches();
    const mine = all.filter(b => b.farmer_id === user.id);
    setBatches(mine);
    const entityIds = [...new Set(mine.map(b => b.current_holder_entity_id).filter(Boolean))] as string[];
    if (entityIds.length > 0) {
      const { data } = await supabase.from('entities').select('*').in('id', entityIds);
      const map: Record<string, Entity> = {};
      (data || []).forEach((e) => {
        const ent = e as Entity;
        map[ent.id] = ent;
      });
      setEntities(map);
    }
  }, [getBatches, user]);

  useEffect(() => {
    loadMyBatches();
  }, [loadMyBatches]);

  const loadBatchEvents = async (batchId: string) => {
    const ev = await getBatchEvents(batchId);
    setEvents(ev);
  };

  const dispatched = batches.filter(b => b.current_holder_entity_id && b.current_holder_entity_id !== b.entity_id);
  const atFarm = batches.filter(b => !b.current_holder_entity_id || b.current_holder_entity_id === b.entity_id);

  const lifecycleEvents = useMemo(() => {
    return events.filter(e => e.payload?.lifecycle_event_type) as LedgerEvent[];
  }, [events]);

  const lifecycleStagesPresent = useMemo(() => {
    const stages = new Set<string>();
    lifecycleEvents.forEach(e => {
      const stage = e.payload?.lifecycle_event_type as string | undefined;
      if (stage) stages.add(stage);
    });
    return stages;
  }, [lifecycleEvents]);

  const missingStages = REQUIRED_STAGES.filter(stage => !lifecycleStagesPresent.has(stage));
  const completenessPct = Math.round(((REQUIRED_STAGES.length - missingStages.length) / REQUIRED_STAGES.length) * 100);

  const clearLifecycleInputs = () => {
    setFieldLocation('');
    setSeedQuantity('');
    setGrowthStage('');
    setFertilizerType('');
    setQuantityKg('');
    setApplicationMethod('');
    setWaterSource('');
    setVolumeLiters('');
    setIrrigationMethod('');
    setChemicalName('');
    setDosage('');
    setJustification('');
    setNotes('');
  };

  const saveOfflineQueue = (next: OfflineLifecycleRequest[]) => {
    setQueue(next);
    localStorage.setItem('ayurchain_lifecycle_offline', JSON.stringify(next));
  };

  const buildLifecyclePayload = (): LifecyclePayload => {
    const payload: LifecyclePayload = {
      lifecycle_event_type: eventType,
      date: eventDate,
      actor_name: profile?.full_name || 'Farm User',
      field_location: fieldLocation || entity?.location || '',
      notes,
    };

    if (eventType === 'Planting') {
      payload.seed_quantity = seedQuantity;
    }
    if (eventType === 'Growth Stage Update') {
      payload.growth_stage = growthStage;
    }
    if (eventType === 'Fertilizer Application') {
      payload.fertilizer_type = fertilizerType;
      payload.quantity_kg = quantityKg;
      payload.application_method = applicationMethod;
    }
    if (eventType === 'Irrigation') {
      payload.water_source = waterSource;
      payload.volume_liters = volumeLiters;
      payload.irrigation_method = irrigationMethod;
    }
    if (eventType === 'Pesticide Treatment') {
      payload.chemical_name = chemicalName;
      payload.dosage = dosage;
      payload.justification = justification;
      payload.requires_review = true;
    }
    return payload;
  };

  const submitLifecycleEvent = async () => {
    if (!user || !selectedBatch) return;
    const payload = buildLifecyclePayload();

    const request = {
      batch_id: selectedBatch.batch_id,
      user_id: user.id,
      event_type: 'TRANSIT' as const,
      payload: {
        ...payload,
        description: `Lifecycle Event: ${payload.lifecycle_event_type}`,
        location: payload.field_location || 'Field',
      },
    };

    if (!isOnline) {
      const next = [...queue, request];
      saveOfflineQueue(next);
      toast.info("Event queued offline. Pending 'Sync'.");
      return;
    }

    setLoading(true);
    try {
      await appendEvent(request);
      if (payload.lifecycle_event_type === 'Pesticide Treatment') {
        await updateBatchStatus(selectedBatch.batch_id, 'qa_pending');
      }
      await loadBatchEvents(selectedBatch.batch_id);
      toast.success('Lifecycle event recorded');
      clearLifecycleInputs();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to log lifecycle event'));
    }
    setLoading(false);
  };

  const syncOffline = async () => {
    if (!isOnline || queue.length === 0) return;
    setLoading(true);
    let ok = 0;
    for (const item of queue) {
      try {
        await appendEvent(item);
        ok += 1;
      } catch {
        // keep unsynced items if needed
      }
    }
    saveOfflineQueue([]);
    if (selectedBatch) await loadBatchEvents(selectedBatch.batch_id);
    toast.success(`Sync completed: ${ok} event(s) confirmed`);
    setLoading(false);
  };

  const verifyImmutability = async () => {
    if (!selectedBatch || lifecycleEvents.length === 0) {
      toast.error('No lifecycle event available for immutability check');
      return;
    }
    const target = lifecycleEvents[lifecycleEvents.length - 1];
    const ts = new Date().toISOString();
    const auditKey = 'ayurchain_immutable_audit';
    try {
      const updateRes = await supabase
        .from('ledger_events')
        .update({ payload: { ...(target.payload || {}), tampered: true } } as never)
        .eq('id', target.id)
        .select();
      const deleteRes = await supabase
        .from('ledger_events')
        .delete()
        .eq('id', target.id)
        .select();

      const updateBlocked = !!updateRes.error || (updateRes.data || []).length === 0;
      const deleteBlocked = !!deleteRes.error || (deleteRes.data || []).length === 0;

      const current = JSON.parse(localStorage.getItem(auditKey) || '[]');
      current.unshift({
        timestamp: ts,
        batch_id: selectedBatch.batch_id,
        event_id: target.id,
        update_blocked: updateBlocked,
        delete_blocked: deleteBlocked,
      });
      localStorage.setItem(auditKey, JSON.stringify(current));

      await loadBatchEvents(selectedBatch.batch_id);
      if (updateBlocked && deleteBlocked) {
        toast.success('Immutability verified: edit/delete attempts were blocked (403 equivalent)');
      } else {
        toast.error('Immutability check failed');
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Immutability verification failed'));
    }
  };

  const simulateIotEvent = async () => {
    if (!user || !selectedBatch) return;
    if (!iotDeviceId || !iotValue) {
      toast.error('deviceId and sensor value are required');
      return;
    }

    const payload = {
      lifecycle_event_type: 'Irrigation',
      date: iotTimestamp.split('T')[0],
      actor_name: 'IoT Gateway',
      field_location: entity?.location || 'Field',
      iot_auto_generated: true,
      iot_device_id: iotDeviceId,
      iot_sensor_type: iotSensorType,
      iot_sensor_value: iotValue,
      iot_sensor_unit: iotUnit,
      iot_timestamp: iotTimestamp,
      description: `IoT Auto-Event: ${iotSensorType}=${iotValue}${iotUnit}`,
      location: entity?.location || 'Field',
    };

    try {
      await appendEvent({
        batch_id: selectedBatch.batch_id,
        user_id: user.id,
        event_type: 'TRANSIT',
        payload,
      });
      await loadBatchEvents(selectedBatch.batch_id);
      toast.success("IoT event auto-appended and flagged as 'IoT Auto-Generated'");
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to append IoT event'));
    }
  };

  const exportComplianceReport = () => {
    if (!selectedBatch) return;
    const w = window.open('', '_blank');
    if (!w) return;
    const certStatus = entity?.organic_certified ? 'Organic Certified' : 'Non-Organic / Pending';
    const rows = lifecycleEvents.map(e => {
      const payload = e.payload || {};
      return `<tr>
        <td style="border:1px solid #ddd;padding:8px;">${payload.lifecycle_event_type || 'N/A'}</td>
        <td style="border:1px solid #ddd;padding:8px;">${new Date(e.timestamp).toLocaleString()}</td>
        <td style="border:1px solid #ddd;padding:8px;">${payload.actor_name || 'Unknown'}</td>
        <td style="border:1px solid #ddd;padding:8px;word-break:break-all;">${e.immutable_hash}</td>
      </tr>`;
    }).join('');
    const missing = missingStages.length > 0 ? missingStages.join(', ') : 'None';

    w.document.write(`<html><head><title>Lifecycle Compliance Report</title>
      <style>body{font-family:system-ui;padding:24px;} table{border-collapse:collapse;width:100%;} h1{margin-bottom:8px;} .meta{color:#555;} .warn{color:#b45309;font-weight:600;}</style>
      </head><body>`);
    w.document.write(`<h1>Lifecycle Compliance Report</h1>`);
    w.document.write(`<p class="meta"><strong>Batch:</strong> ${selectedBatch.batch_id} | <strong>Herb:</strong> ${selectedBatch.herb_name}</p>`);
    w.document.write(`<p class="meta"><strong>Farm Certification Status:</strong> ${certStatus}</p>`);
    w.document.write(`<p class="${missingStages.length ? 'warn' : 'meta'}"><strong>Missing Lifecycle Stages:</strong> ${missing}</p>`);
    w.document.write(`<table><thead><tr><th style="border:1px solid #ddd;padding:8px;text-align:left;">Lifecycle Event</th><th style="border:1px solid #ddd;padding:8px;text-align:left;">Timestamp</th><th style="border:1px solid #ddd;padding:8px;text-align:left;">Actor</th><th style="border:1px solid #ddd;padding:8px;text-align:left;">Blockchain Hash</th></tr></thead><tbody>${rows}</tbody></table>`);
    w.document.write(`</body></html>`);
    w.document.close();
    w.print();
  };

  return (
    <DashboardLayout title="My Batches">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {isOnline ? <Wifi className="h-4 w-4 text-secondary" /> : <WifiOff className="h-4 w-4 text-destructive" />}
          {isOnline ? 'Online' : "Offline (Queued – Pending 'Sync')"}
          {queue.length > 0 && (
            <Button size="sm" variant="outline" onClick={syncOffline} disabled={!isOnline || loading} className="ml-auto">
              Sync {queue.length}
            </Button>
          )}
        </div>

        <div>
          <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
            <Truck className="h-4 w-4 text-primary" /> Dispatched ({dispatched.length})
          </h3>
          <div className="space-y-2">
            {dispatched.map(b => {
              const holder = b.current_holder_entity_id ? entities[b.current_holder_entity_id] : null;
              return (
                <div key={b.id} className="bg-card p-4 rounded-lg shadow-sm border border-border">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-sm font-medium text-foreground">{b.herb_name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{b.batch_id}</p>
                    </div>
                    <span className="text-xs bg-accent/10 text-accent px-2 py-0.5 rounded-full">{b.status}</span>
                  </div>
                  <Button size="sm" variant="outline" className="mt-3" onClick={() => { setSelectedBatch(b); loadBatchEvents(b.batch_id); }}>
                    Open Batch Overview
                  </Button>
                  {holder && (
                    <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground">
                      <ArrowRight className="h-3 w-3" />
                      Currently held by: <span className="font-medium text-foreground">{holder.name}</span>
                    </div>
                  )}
                </div>
              );
            })}
            {dispatched.length === 0 && <p className="text-sm text-muted-foreground">No batches dispatched yet.</p>}
          </div>
        </div>

        <div>
          <h3 className="text-sm font-bold text-foreground mb-3">At Farm ({atFarm.length})</h3>
          <div className="space-y-2">
            {atFarm.map(b => (
              <div key={b.id} className="bg-card p-3 rounded-lg shadow-sm border border-border flex justify-between items-center gap-2">
                <div>
                  <p className="text-sm font-medium text-foreground">{b.herb_name}</p>
                  <p className="text-xs text-muted-foreground font-mono">{b.batch_id}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">{b.status}</span>
                  <Button size="sm" variant="outline" onClick={() => { setSelectedBatch(b); loadBatchEvents(b.batch_id); }}>
                    View
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {selectedBatch && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="bg-card p-5 rounded-xl border border-border">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{selectedBatch.herb_name}</p>
                    <p className="text-xs text-muted-foreground font-mono">{selectedBatch.batch_id}</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${missingStages.length > 0 ? 'bg-destructive/10 text-destructive' : 'bg-secondary/10 text-secondary'}`}>
                    Completeness: {completenessPct}%
                  </span>
                </div>
                <div className="mt-3">
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className={`h-full ${completenessPct === 100 ? 'bg-secondary' : 'bg-primary'}`} style={{ width: `${completenessPct}%` }} />
                  </div>
                </div>
                {missingStages.length > 0 && (
                  <div className="mt-3 text-xs text-destructive">
                    Missing Lifecycle Data: {missingStages.join(', ')}
                  </div>
                )}
                <div className="mt-3 flex gap-2">
                  <Button size="sm" variant="outline" onClick={verifyImmutability}>
                    <ShieldAlert className="h-4 w-4 mr-1" /> Verify Immutability
                  </Button>
                  <Button size="sm" variant="outline" onClick={exportComplianceReport}>
                    <Download className="h-4 w-4 mr-1" /> Export Compliance Report (PDF)
                  </Button>
                </div>
              </div>

              <div className="bg-card p-5 rounded-xl border border-border space-y-3">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-primary" />
                  <p className="text-sm font-semibold">Add Lifecycle Event</p>
                </div>
                <div>
                  <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Event Type</Label>
                  <select
                    value={eventType}
                    onChange={e => setEventType(e.target.value as LifecycleType)}
                    className="mt-1 w-full h-10 px-3 rounded-lg bg-background border border-input text-sm"
                  >
                    <option>Planting</option>
                    <option>Growth Stage Update</option>
                    <option>Fertilizer Application</option>
                    <option>Irrigation</option>
                    <option>Pesticide Treatment</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Date</Label>
                    <Input type="date" className="mt-1" value={eventDate} onChange={e => setEventDate(e.target.value)} />
                  </div>
                  <div>
                    <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Field Location</Label>
                    <Input className="mt-1" value={fieldLocation} onChange={e => setFieldLocation(e.target.value)} placeholder="Field / Plot" />
                  </div>
                </div>

                {eventType === 'Planting' && (
                  <div>
                    <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Seed Quantity</Label>
                    <Input className="mt-1" value={seedQuantity} onChange={e => setSeedQuantity(e.target.value)} placeholder="e.g., 2 kg" />
                  </div>
                )}
                {eventType === 'Growth Stage Update' && (
                  <div>
                    <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Growth Stage</Label>
                    <Input className="mt-1" value={growthStage} onChange={e => setGrowthStage(e.target.value)} placeholder="Germination / Vegetative / Flowering" />
                  </div>
                )}
                {eventType === 'Fertilizer Application' && (
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Fertilizer Type</Label>
                      <Input className="mt-1" value={fertilizerType} onChange={e => setFertilizerType(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Quantity (kg)</Label>
                      <Input className="mt-1" value={quantityKg} onChange={e => setQuantityKg(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Method</Label>
                      <Input className="mt-1" value={applicationMethod} onChange={e => setApplicationMethod(e.target.value)} />
                    </div>
                  </div>
                )}
                {eventType === 'Irrigation' && (
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Water Source</Label>
                      <Input className="mt-1" value={waterSource} onChange={e => setWaterSource(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Volume (L)</Label>
                      <Input className="mt-1" value={volumeLiters} onChange={e => setVolumeLiters(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Method</Label>
                      <Input className="mt-1" value={irrigationMethod} onChange={e => setIrrigationMethod(e.target.value)} />
                    </div>
                  </div>
                )}
                {eventType === 'Pesticide Treatment' && (
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Chemical Name</Label>
                      <Input className="mt-1" value={chemicalName} onChange={e => setChemicalName(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Dosage</Label>
                      <Input className="mt-1" value={dosage} onChange={e => setDosage(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Justification</Label>
                      <Input className="mt-1" value={justification} onChange={e => setJustification(e.target.value)} />
                    </div>
                  </div>
                )}
                <div>
                  <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Notes</Label>
                  <Input className="mt-1" value={notes} onChange={e => setNotes(e.target.value)} />
                </div>
                <Button className="w-full" onClick={submitLifecycleEvent} disabled={loading}>
                  Submit
                </Button>
              </div>

              <div className="bg-card p-5 rounded-xl border border-border space-y-3">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-primary" />
                  <p className="text-sm font-semibold">IoT Sensor Auto-Event (Optional)</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">deviceId</Label>
                    <Input className="mt-1" value={iotDeviceId} onChange={e => setIotDeviceId(e.target.value)} placeholder="sensor-001" />
                  </div>
                  <div>
                    <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">sensorType</Label>
                    <Input className="mt-1" value={iotSensorType} onChange={e => setIotSensorType(e.target.value)} />
                  </div>
                  <div>
                    <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">value</Label>
                    <Input className="mt-1" value={iotValue} onChange={e => setIotValue(e.target.value)} />
                  </div>
                  <div>
                    <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">unit</Label>
                    <Input className="mt-1" value={iotUnit} onChange={e => setIotUnit(e.target.value)} />
                  </div>
                </div>
                <div>
                  <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">timestamp</Label>
                  <Input className="mt-1" value={iotTimestamp} onChange={e => setIotTimestamp(e.target.value)} />
                </div>
                <Button variant="outline" className="w-full" onClick={simulateIotEvent}>
                  Simulate POST /api/v1/iot/event
                </Button>
              </div>
            </div>

            <div className="bg-card p-5 rounded-xl border border-border">
              <p className="text-sm font-semibold text-foreground mb-3">Lifecycle Timeline</p>
              <div className="space-y-3 max-h-[70vh] overflow-y-auto">
                {lifecycleEvents.map(e => (
                  <div key={e.id} className="border border-border rounded-lg p-3">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <p className="text-sm font-medium text-foreground">{e.payload?.lifecycle_event_type || 'Lifecycle Event'}</p>
                        <p className="text-xs text-muted-foreground">{new Date(e.timestamp).toLocaleString()}</p>
                      </div>
                      <span className="text-[10px] bg-muted px-2 py-1 rounded font-mono">Hash: {e.immutable_hash.slice(0, 10)}...</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">{e.payload?.description}</p>
                    {e.payload?.iot_auto_generated && (
                      <p className="text-xs text-primary mt-1">IoT Auto-Generated · Sensor timestamp: {e.payload?.iot_timestamp}</p>
                    )}
                    {e.payload?.requires_review && (
                      <p className="text-xs text-destructive mt-1">Requires Review</p>
                    )}
                  </div>
                ))}
                {lifecycleEvents.length === 0 && (
                  <p className="text-sm text-muted-foreground">No lifecycle events yet for this batch.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
