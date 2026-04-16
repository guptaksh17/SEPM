import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Leaf, ScanLine, Shield, Truck, Beaker, Search } from 'lucide-react';

export default function LandingPage() {
  const [batchId, setBatchId] = useState('');
  const [scanning, setScanning] = useState(false);
  const navigate = useNavigate();

  const handleScan = () => {
    if (batchId.trim()) {
      navigate(`/consumer/${batchId.trim()}`);
    }
  };

  const simulateQR = () => {
    setScanning(true);
    setTimeout(() => {
      setBatchId('AYR-DEMO-0001');
      setScanning(false);
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container flex h-14 items-center justify-between">
          <div className="flex items-center gap-2">
            <Leaf className="h-5 w-5 text-primary" />
            <span className="font-bold text-foreground">AyurChain</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate('/login')}>
            Portal Login
          </Button>
        </div>
      </nav>

      {/* Hero */}
      <section className="container py-20 md:py-32">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-2xl mx-auto text-center"
        >
          <div className="inline-flex items-center gap-2 bg-muted text-muted-foreground px-3 py-1 rounded-full text-xs font-medium uppercase tracking-wider mb-6">
            <Shield className="h-3 w-3" /> Immutable Traceability
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-foreground leading-tight mb-4" style={{ textWrap: 'balance' }}>
            Botanical integrity, immutably recorded.
          </h1>
          <p className="text-lg text-muted-foreground mb-10" style={{ textWrap: 'balance' }}>
            Track every Ayurvedic herb from farm to formulation. Verify authenticity, quality, and compliance with a single scan.
          </p>

          {/* QR Simulator */}
          <div className="bg-card p-6 rounded-xl shadow-card border border-border max-w-md mx-auto">
            <div className="flex items-center gap-2 mb-4">
              <ScanLine className="h-5 w-5 text-primary" />
              <h3 className="font-semibold text-foreground">Verify a Product</h3>
            </div>
            <div className="flex gap-2 mb-3">
              <Input
                placeholder="Enter Batch ID (e.g., AYR-DEMO-0001)"
                value={batchId}
                onChange={e => setBatchId(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleScan()}
              />
              <Button onClick={handleScan} disabled={!batchId.trim()}>
                <Search className="h-4 w-4" />
              </Button>
            </div>
            <Button variant="capture" className="w-full py-3" onClick={simulateQR} disabled={scanning}>
              {scanning ? (
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-primary animate-pulse" /> Scanning...
                </span>
              ) : (
                'Simulate QR Code Scan'
              )}
            </Button>
          </div>
        </motion.div>
      </section>

      {/* Features */}
      <section className="container pb-20">
        <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
          {[
            { icon: Leaf, title: 'Farm to Formula', desc: 'Every harvest logged with GPS coordinates and timestamp.' },
            { icon: Beaker, title: 'Lab Certified', desc: 'Quality inspectors verify pesticide and moisture levels on-chain.' },
            { icon: Truck, title: 'Transit Tracked', desc: 'Real-time logistics checkpoints across the supply chain.' },
          ].map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.1 }}
              className="bg-card p-6 rounded-xl shadow-card border border-border"
            >
              <f.icon className="h-8 w-8 text-secondary mb-3" />
              <h3 className="font-semibold text-foreground mb-1">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-6">
        <div className="container text-center text-xs text-muted-foreground">
          AyurChain — Botanical traceability on an immutable ledger.
        </div>
      </footer>
    </div>
  );
}
