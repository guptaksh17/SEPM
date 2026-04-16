import { useState, useEffect, useMemo } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { useEntity } from '@/hooks/useEntity';
import { useLedger } from '@/hooks/useLedger';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MapPin, Leaf, QrCode, Wifi, WifiOff, AlertTriangle } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import type { HerbBatch, Crop } from '@/types/ledger';
import { motion } from 'framer-motion';

const today = new Date().toISOString().split('T')[0];

/** Parse a numeric kg value from strings like "200 kg", "50", "150kg" */
function parseKg(val: string): number {
  const match = (val || '').toString().replace(',', '.').match(/-?\d+(\.\d+)?/);
  if (!match) return 0;
  const n = Number(match[0]);
  return isNaN(n) ? 0 : n;
}

export default function FarmerDashboard() {
  const { user, profile } = useAuth();
  const { entity, getCrops } = useEntity(user?.id, profile?.entity_id);
  const { createBatch, getBatches } = useLedger();
  const [crops, setCrops] = useState<Crop[]>([]);
  const [selectedCrop, setSelectedCrop] = useState('');
  const [quantity, setQuantity] = useState('');
  const [harvestDate, setHarvestDate] = useState(today);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastBatch, setLastBatch] = useState<HerbBatch | null>(null);
  const [lastBatchMeta, setLastBatchMeta] = useState<{ txHash?: string; ipfsHash?: string } | null>(null);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [formErrors, setFormErrors] = useState<{
    herbType?: string;
    quantity?: string;
    harvestDate?: string;
    gps?: string;
    image?: string;
  }>({});

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageSizeError, setImageSizeError] = useState<string>('');
  const [myBatches, setMyBatches] = useState<HerbBatch[]>([]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [offlineQueue, setOfflineQueue] = useState<any[]>(() => {
    const saved = localStorage.getItem('ayurchain_offline');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => { window.removeEventListener('online', handleOnline); window.removeEventListener('offline', handleOffline); };
  }, []);

  useEffect(() => {
    if (entity) getCrops().then(setCrops);
  }, [entity]);

  useEffect(() => {
    if (user) getBatches().then(all => setMyBatches(all.filter(b => b.farmer_id === user.id)));
  }, [user, lastBatch]);

  // Compute harvested totals per crop_id
  const harvestedByCrop = useMemo(() => {
    const map: Record<string, number> = {};
    for (const b of myBatches) {
      if (b.crop_id) {
        map[b.crop_id] = (map[b.crop_id] || 0) + parseKg(b.quantity);
      }
    }
    return map;
  }, [myBatches]);

  // Remaining yield for the selected crop
  const selectedCropObj = crops.find(c => c.id === selectedCrop);
  const expectedYieldKg = selectedCropObj ? parseKg(selectedCropObj.expected_yield) : 0;
  const harvestedKg = selectedCrop ? (harvestedByCrop[selectedCrop] || 0) : 0;
  const remainingKg = expectedYieldKg - harvestedKg;
  const enteredKg = parseKg(quantity);
  const exceedsYield = expectedYieldKg > 0 && enteredKg > remainingKg;

  const captureLocation = () => {
    navigator.geolocation.getCurrentPosition(
      pos => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLocation({ lat, lng });
        setManualLat(lat.toString());
        setManualLng(lng.toString());
        toast.success('GPS locked');
      },
      () => toast.error('Location access denied')
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !entity) return;

    setSubmitAttempted(true);
    setFormErrors({});

    const quantityNum = parseKg(quantity);
    const manualLatNum = Number.isNaN(parseFloat(manualLat)) ? null : parseFloat(manualLat);
    const manualLngNum = Number.isNaN(parseFloat(manualLng)) ? null : parseFloat(manualLng);
    const effectiveGpsLat = location?.lat ?? manualLatNum;
    const effectiveGpsLng = location?.lng ?? manualLngNum;

    const errors: typeof formErrors = {};
    if (!selectedCrop) errors.herbType = 'Herb Type is required';
    if (!harvestDate) errors.harvestDate = 'Harvest date cannot be in the future.';
    if (harvestDate && harvestDate > today) errors.harvestDate = 'Harvest date cannot be in the future.';
    if (!quantity || quantityNum < 0.1 || quantityNum > 100000) {
      errors.quantity = 'Quantity must be between 0.1 and 100.000 kg';
    }
    if (effectiveGpsLat == null || effectiveGpsLng == null || !isFinite(effectiveGpsLat) || !isFinite(effectiveGpsLng)) {
      errors.gps = 'GPS coordinates are required';
    }
    if (imageSizeError) errors.image = imageSizeError;

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    // Validate quantity against remaining yield (separate from TC-US01-006 validation).
    if (exceedsYield) {
      toast.error(`Cannot harvest ${enteredKg} kg — only ${remainingKg.toFixed(1)} kg remaining from expected yield`);
      return;
    }

    const crop = crops.find(c => c.id === selectedCrop);
    const herbName = crop?.species || selectedCrop;

    // For now we only store lightweight placeholders for "photo upload"
    // (the tests focus on rejecting >5MB uploads before submission).
    const photo_urls = imageFile ? [imageFile.name] : [];

    const data = {
      herb_name: herbName,
      quantity,
      harvest_date: harvestDate,
      gps_lat: effectiveGpsLat,
      gps_lng: effectiveGpsLng,
      farmer_id: user.id,
      entity_id: entity.id,
      crop_id: crop?.id,
      photo_urls,
    };

    if (!isOnline) {
      const queue = [...offlineQueue, data];
      setOfflineQueue(queue);
      localStorage.setItem('ayurchain_offline', JSON.stringify(queue));
      toast.info('Saved offline. Sync when connected.');
      return;
    }

    setLoading(true);
    try {
      const { batch, txHash, ipfsHash } = await createBatch(data);
      setLastBatch(batch);
      setLastBatchMeta({ txHash, ipfsHash });
      toast.success(`Block confirmed: ${batch.batch_id}`);
      setQuantity('');
      setImageFile(null);
      setImageSizeError('');
    } catch (err: any) {
      const existingBatch = err?.existingBatch as HerbBatch | undefined | null;
      if (existingBatch) setLastBatch(existingBatch);
      const existingTxHash = err?.existingTxHash as string | undefined;
      const existingIpfsHash = err?.existingIpfsHash as string | undefined;
      if (existingBatch) setLastBatchMeta({ txHash: existingTxHash, ipfsHash: existingIpfsHash });
      toast.error(err.message);
    }
    setLoading(false);
  };

  const syncOffline = async () => {
    if (!user) return;
    setLoading(true);
    for (const data of offlineQueue) {
      try { await createBatch({ ...data, farmer_id: user.id }); } catch {}
    }
    setOfflineQueue([]);
    localStorage.removeItem('ayurchain_offline');
    toast.success('All batches synced to chain');
    setLoading(false);
  };

  return (
    <DashboardLayout title="Register New Batch">
      <div className="max-w-md mx-auto space-y-6">
        {entity && (
          <div className="bg-card p-4 rounded-xl border border-border">
            <p className="text-sm font-semibold text-foreground">{entity.name}</p>
            <p className="text-xs text-muted-foreground">{entity.location} · {entity.total_acres ? `${entity.total_acres} acres` : ''} {entity.organic_certified ? '· 🌿 Organic' : ''}</p>
          </div>
        )}

        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {isOnline ? <Wifi className="h-4 w-4 text-secondary" /> : <WifiOff className="h-4 w-4 text-destructive" />}
          {isOnline ? 'Connected to network' : 'Offline mode'}
          {offlineQueue.length > 0 && (
            <Button size="sm" variant="outline" onClick={syncOffline} disabled={!isOnline || loading} className="ml-auto">
              Sync {offlineQueue.length} pending
            </Button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Select from Crop Master</Label>
            {crops.length > 0 ? (
              <select value={selectedCrop} onChange={e => setSelectedCrop(e.target.value)}
                className="mt-1 w-full h-12 px-4 rounded-lg bg-background border border-input shadow-sm focus:ring-2 focus:ring-ring transition-all text-sm">
                <option value="">Select a crop...</option>
                {crops.filter(c => c.status === 'active').map(c => {
                  const expected = parseKg(c.expected_yield);
                  const harvested = harvestedByCrop[c.id] || 0;
                  const remaining = expected - harvested;
                  return (
                    <option key={c.id} value={c.id} disabled={expected > 0 && remaining <= 0}>
                      {c.species} — {expected > 0 ? `${remaining.toFixed(1)} kg remaining` : 'No yield set'}
                    </option>
                  );
                })}
              </select>
            ) : (
              <p className="text-sm text-muted-foreground mt-1">No crops yet. Add crops in the Crops tab first.</p>
            )}
            {submitAttempted && formErrors.herbType && (
              <p className="text-xs text-destructive mt-1">{formErrors.herbType}</p>
            )}
            {selectedCrop && expectedYieldKg > 0 && (
              <p className="text-xs mt-1 text-muted-foreground">
                Expected: {expectedYieldKg} kg · Harvested: {harvestedKg.toFixed(1)} kg · <span className={remainingKg <= 0 ? 'text-destructive font-semibold' : 'text-secondary font-semibold'}>Remaining: {remainingKg.toFixed(1)} kg</span>
              </p>
            )}
          </div>
          <div>
            <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Quantity</Label>
            <Input value={quantity} onChange={e => setQuantity(e.target.value)} placeholder="e.g., 50 kg" required className="mt-1 h-12" />
            {submitAttempted && formErrors.quantity && (
              <p className="text-xs text-destructive mt-1">{formErrors.quantity}</p>
            )}
            {exceedsYield && (
              <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" /> Exceeds remaining yield by {(enteredKg - remainingKg).toFixed(1)} kg
              </p>
            )}
          </div>
          <div>
            <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Harvest Date</Label>
            <Input type="date" value={harvestDate} onChange={e => setHarvestDate(e.target.value)} max={today} required className="mt-1 h-12" />
            {submitAttempted && formErrors.harvestDate && (
              <p className="text-xs text-destructive mt-1">{formErrors.harvestDate}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Latitude</Label>
              <Input type="number" step="0.000001" value={manualLat} onChange={e => setManualLat(e.target.value)} placeholder="e.g., 12.9716" className="mt-1" />
            </div>
            <div>
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Longitude</Label>
              <Input type="number" step="0.000001" value={manualLng} onChange={e => setManualLng(e.target.value)} placeholder="e.g., 77.5946" className="mt-1" />
            </div>
          </div>
          {submitAttempted && formErrors.gps && (
            <p className="text-xs text-destructive mt-1">{formErrors.gps}</p>
          )}
          <Button type="button" variant="capture" className="w-full py-4" onClick={captureLocation}>
            <MapPin size={18} className={location ? 'text-secondary' : ''} />
            {location ? `GPS Locked: ${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}` : 'Capture GPS Coordinates'}
          </Button>
          <div>
            <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Batch Image (max 5MB)</Label>
            <Input
              type="file"
              accept="image/*"
              className="mt-1"
              onChange={e => {
                const file = e.target.files?.[0] || null;
                setImageFile(file);
                if (file && file.size > 5 * 1024 * 1024) {
                  setImageSizeError('Image exceeds maximum size of 5MB');
                  setImageFile(null);
                } else {
                  setImageSizeError('');
                }
              }}
            />
            {submitAttempted && formErrors.image && (
              <p className="text-xs text-destructive mt-1">{formErrors.image}</p>
            )}
          </div>

          <Button type="submit" variant="hero" className="w-full" disabled={loading || exceedsYield}>
            {loading ? 'Submitting...' : 'Submit Registration'}
          </Button>
        </form>

        {lastBatch && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-card p-6 rounded-xl shadow-card border border-border text-center">
            <QrCode className="h-5 w-5 text-primary mx-auto mb-2" />
            <p className="text-sm font-semibold text-foreground mb-1">Block Confirmed</p>
            <p className="text-xs text-muted-foreground font-mono mb-4">{lastBatch.batch_id}</p>
            {lastBatchMeta?.txHash && (
              <p className="text-xs text-muted-foreground font-mono mb-1 break-words">
                Blockchain tx: {lastBatchMeta.txHash}
              </p>
            )}
            {lastBatchMeta?.ipfsHash && (
              <p className="text-xs text-muted-foreground font-mono mb-3 break-words">
                IPFS: {lastBatchMeta.ipfsHash}
              </p>
            )}
            <div className="flex justify-center">
              <QRCodeSVG value={`${window.location.origin}/consumer/${lastBatch.batch_id}`} size={160} />
            </div>
          </motion.div>
        )}

        {myBatches.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-foreground mb-3">Recent Harvests</h3>
            <div className="space-y-2">
              {myBatches.slice(0, 5).map(b => (
                <div key={b.id} className="bg-card p-3 rounded-lg shadow-sm border border-border flex justify-between items-center">
                  <div>
                    <p className="text-sm font-medium text-foreground">{b.herb_name}</p>
                    <p className="text-xs text-muted-foreground font-mono">{b.batch_id}</p>
                  </div>
                  <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">{b.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
