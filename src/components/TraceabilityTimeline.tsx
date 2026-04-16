import { motion } from 'framer-motion';
import { CheckCircle2, Beaker, MapPin, Truck, Award, Package, AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Inbox } from 'lucide-react';
import type { LedgerEvent } from '@/types/ledger';
import type { LucideIcon } from 'lucide-react';

const iconMap: Record<string, LucideIcon> = {
  HARVEST: CheckCircle2,
  TRANSIT: Truck,
  PICKUP: ArrowDownToLine,
  DROPOFF: ArrowUpFromLine,
  QA_TEST: Beaker,
  FORMULATION: Package,
  CERTIFICATION: Award,
  RECEIVE: Inbox,
};

export function TraceabilityTimeline({ events, rejected }: { events: LedgerEvent[]; rejected?: boolean }) {
  return (
    <div className={`relative pl-8 space-y-8 ${rejected ? 'integrity-failure rounded-xl p-4' : ''}`}>
      {rejected && (
        <div className="flex items-center gap-2 text-destructive font-semibold mb-4">
          <AlertTriangle className="h-5 w-5" />
          Integrity Failure: Batch rejected during QA inspection
        </div>
      )}
      <div className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-border" />
      {events.map((event, index) => {
        const Icon = iconMap[event.event_type] || CheckCircle2;
        const entityName = event.payload?.facility_name || event.payload?.transport_entity_name || event.payload?.factory_name;
        const title = event.payload?.lifecycle_event_type || event.event_type.replace('_', ' ');
        return (
          <motion.div
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.1 }}
            key={event.id}
            className="relative"
          >
            <div className="absolute -left-[29px] top-1 p-1 bg-background rounded-full border-2 border-primary shadow-sm">
              <Icon size={14} className="text-primary" />
            </div>
            <div className="bg-card p-5 rounded-xl shadow-card border border-transparent hover:border-border transition-all">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h4 className="font-semibold text-foreground">{title}</h4>
                  {entityName && (
                    <p className="text-xs text-primary font-medium">{entityName}</p>
                  )}
                </div>
                <span className="text-[10px] font-mono text-muted-foreground bg-muted px-2 py-1 rounded uppercase tracking-wider">
                  Hash: {event.immutable_hash.substring(0, 8)}...
                </span>
              </div>
              <p className="text-sm text-muted-foreground mb-4">{event.payload?.description || 'Event recorded'}</p>
              <div className="flex flex-wrap justify-between gap-2 text-[12px]">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin size={14} /> {event.payload?.location || 'Verified Facility'}
                </div>
                <div className="text-muted-foreground">
                  {new Date(event.timestamp).toLocaleString()}
                </div>
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
