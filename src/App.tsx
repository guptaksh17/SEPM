import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import LandingPage from "./pages/LandingPage";
import ConsumerView from "./pages/ConsumerView";
import LoginPage from "./pages/LoginPage";
import EntitySetup from "./pages/EntitySetup";
import FarmerDashboard from "./pages/FarmerDashboard";
import FarmerCrops from "./pages/FarmerCrops";
import FarmerDispatches from "./pages/FarmerDispatches";
import LogisticsDashboard from "./pages/LogisticsDashboard";
import InspectorDashboard from "./pages/InspectorDashboard";
import ManufacturerDashboard from "./pages/ManufacturerDashboard";
import ManufacturerFormulate from "./pages/ManufacturerFormulate";
import CertifierDashboard from "./pages/CertifierDashboard";
import RegulatorDashboard from "./pages/RegulatorDashboard";
import RegulatorEntities from "./pages/RegulatorEntities";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function AuthRedirect() {
  const { user, profile, loading } = useAuth();
  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><span className="text-muted-foreground text-sm">Syncing...</span></div>;
  if (!user) return <LoginPage />;
  if (profile && !profile.entity_id) return <Navigate to="/setup" replace />;
  if (profile) return <Navigate to={`/${profile.role}`} replace />;
  return <LoginPage />;
}

function SetupGuard() {
  const { user, profile, loading } = useAuth();
  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><span className="text-muted-foreground text-sm">Syncing...</span></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (profile?.entity_id) return <Navigate to={`/${profile.role}`} replace />;
  return <EntitySetup />;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/consumer/:batchId" element={<ConsumerView />} />
            <Route path="/login" element={<AuthRedirect />} />
            <Route path="/setup" element={<SetupGuard />} />

            {/* Farmer routes */}
            <Route path="/farmer" element={<ProtectedRoute allowedRoles={['farmer']}><FarmerDashboard /></ProtectedRoute>} />
            <Route path="/farmer/crops" element={<ProtectedRoute allowedRoles={['farmer']}><FarmerCrops /></ProtectedRoute>} />
            <Route path="/farmer/dispatches" element={<ProtectedRoute allowedRoles={['farmer']}><FarmerDispatches /></ProtectedRoute>} />

            {/* Other roles */}
            <Route path="/logistics" element={<ProtectedRoute allowedRoles={['logistics']}><LogisticsDashboard /></ProtectedRoute>} />
            <Route path="/inspector" element={<ProtectedRoute allowedRoles={['inspector']}><InspectorDashboard /></ProtectedRoute>} />

            {/* Manufacturer routes */}
            <Route path="/manufacturer" element={<ProtectedRoute allowedRoles={['manufacturer']}><ManufacturerDashboard /></ProtectedRoute>} />
            <Route path="/manufacturer/formulate" element={<ProtectedRoute allowedRoles={['manufacturer']}><ManufacturerFormulate /></ProtectedRoute>} />

            <Route path="/certifier" element={<ProtectedRoute allowedRoles={['certifier']}><CertifierDashboard /></ProtectedRoute>} />

            {/* Regulator routes */}
            <Route path="/regulator" element={<ProtectedRoute allowedRoles={['regulator']}><RegulatorDashboard /></ProtectedRoute>} />
            <Route path="/regulator/entities" element={<ProtectedRoute allowedRoles={['regulator']}><RegulatorEntities /></ProtectedRoute>} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
