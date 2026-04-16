import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { useEntity } from '@/hooks/useEntity';
import { Input } from '@/components/ui/input';
import { Building2, MapPin, Search } from 'lucide-react';
import type { Entity } from '@/types/ledger';

const typeLabels: Record<string, string> = {
  farm: '🌱 Farm',
  lab: '🔬 Lab',
  transport: '🚛 Transport',
  factory: '🏭 Factory',
  certifier: '📜 Certifier',
  regulator: '⚖️ Regulator',
};

export default function RegulatorEntities() {
  const { user, profile } = useAuth();
  const { getAllEntities } = useEntity(user?.id, profile?.entity_id);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');

  useEffect(() => { getAllEntities().then(setEntities); }, []);

  const filtered = entities.filter(e => {
    if (filterType && e.entity_type !== filterType) return false;
    if (search && !e.name.toLowerCase().includes(search.toLowerCase()) && !e.location.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <DashboardLayout title="Entity Directory">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex gap-3 flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search entities..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </div>
          <select value={filterType} onChange={e => setFilterType(e.target.value)}
            className="h-10 px-3 rounded-lg bg-background border border-input text-sm">
            <option value="">All Types</option>
            <option value="farm">Farms</option>
            <option value="lab">Labs</option>
            <option value="transport">Transport</option>
            <option value="factory">Factories</option>
            <option value="certifier">Certifiers</option>
          </select>
        </div>

        <p className="text-xs text-muted-foreground">{filtered.length} entities registered</p>

        <div className="space-y-2">
          {filtered.map(e => (
            <div key={e.id} className="bg-card p-4 rounded-lg shadow-sm border border-border">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-primary" />
                  <p className="font-medium text-foreground text-sm">{e.name}</p>
                </div>
                <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                  {typeLabels[e.entity_type] || e.entity_type}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {e.location || 'N/A'}</span>
                {e.license_number && <span>License: {e.license_number}</span>}
                {e.accreditation && <span>Accreditation: {e.accreditation}</span>}
                {e.gmp_license && <span>GMP: {e.gmp_license}</span>}
                {e.total_acres && <span>Acres: {e.total_acres}</span>}
                {e.organic_certified && <span>🌿 Organic Certified</span>}
              </div>
              <p className="text-[10px] text-muted-foreground font-mono mt-1">ID: {e.id}</p>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
