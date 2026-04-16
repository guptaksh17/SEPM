import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import FarmerDispatches from "./FarmerDispatches";

const {
  mockGetBatches,
  mockGetBatchEvents,
  mockAppendEvent,
  mockUpdateBatchStatus,
  mockToastSuccess,
  mockToastError,
  mockToastInfo,
} = vi.hoisted(() => ({
  mockGetBatches: vi.fn(),
  mockGetBatchEvents: vi.fn(),
  mockAppendEvent: vi.fn(),
  mockUpdateBatchStatus: vi.fn(),
  mockToastSuccess: vi.fn(),
  mockToastError: vi.fn(),
  mockToastInfo: vi.fn(),
}));

const farmerUser = { id: "user-1" };
const farmerProfile = { full_name: "Test Farmer", entity_id: "entity-1" };
const farmEntity = {
  id: "entity-1",
  name: "Green Leaf Farm",
  location: "Bengaluru",
  organic_certified: true,
};

const batch = {
  id: "b1",
  batch_id: "AYR-BATCH-001",
  herb_name: "Withania somnifera",
  quantity: "50 kg",
  harvest_date: "2026-03-25",
  gps_lat: 12.97,
  gps_lng: 77.59,
  farmer_id: "user-1",
  status: "active",
  formulated_into: null,
  entity_id: "entity-1",
  crop_id: null,
  photo_urls: [],
  current_holder_entity_id: "entity-1",
  created_at: "2026-03-25T00:00:00Z",
};

type MockSupabaseState = {
  entitiesData: unknown[];
  immutableUpdateBlocked: boolean;
  immutableDeleteBlocked: boolean;
};

const supabaseState: MockSupabaseState = {
  entitiesData: [],
  immutableUpdateBlocked: true,
  immutableDeleteBlocked: true,
};

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: farmerUser, profile: farmerProfile }),
}));

vi.mock("@/hooks/useEntity", () => ({
  useEntity: () => ({ entity: farmEntity }),
}));

vi.mock("@/hooks/useLedger", () => ({
  useLedger: () => ({
    getBatches: mockGetBatches,
    getBatchEvents: mockGetBatchEvents,
    appendEvent: mockAppendEvent,
    updateBatchStatus: mockUpdateBatchStatus,
  }),
}));

vi.mock("@/components/DashboardLayout", () => ({
  DashboardLayout: ({ children, title }: { children: React.ReactNode; title: string }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

vi.mock("sonner", () => ({
  toast: {
    success: mockToastSuccess,
    error: mockToastError,
    info: mockToastInfo,
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table === "entities") {
        return {
          select: () => ({
            in: async () => ({ data: supabaseState.entitiesData }),
          }),
        };
      }
      if (table === "ledger_events") {
        return {
          update: () => ({
            eq: () => ({
              select: async () =>
                supabaseState.immutableUpdateBlocked
                  ? { data: [], error: { message: "forbidden" } }
                  : { data: [{ id: "ok" }], error: null },
            }),
          }),
          delete: () => ({
            eq: () => ({
              select: async () =>
                supabaseState.immutableDeleteBlocked
                  ? { data: [], error: { message: "forbidden" } }
                  : { data: [{ id: "ok" }], error: null },
            }),
          }),
        };
      }
      return {
        select: () => ({
          in: async () => ({ data: [] }),
          eq: async () => ({ data: [] }),
        }),
      };
    },
  },
}));

function getLifecycleEventCall() {
  const call = mockAppendEvent.mock.calls[mockAppendEvent.mock.calls.length - 1];
  return call?.[0];
}

function getControlByLabelText(labelText: string): HTMLElement {
  const label = screen.getByText(labelText);
  const container = label.parentElement;
  if (!container) throw new Error(`Container not found for label: ${labelText}`);
  const control = container.querySelector("input, select, textarea");
  if (!control) throw new Error(`Control not found for label: ${labelText}`);
  return control as HTMLElement;
}

async function openBatchOverview() {
  render(<FarmerDispatches />);
  const viewBtn = await screen.findByRole("button", { name: "View" });
  fireEvent.click(viewBtn);
  await screen.findByText("Lifecycle Timeline");
}

describe("FarmerDispatches lifecycle regression suite (TC-LC-001..010)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    supabaseState.entitiesData = [farmEntity];
    supabaseState.immutableUpdateBlocked = true;
    supabaseState.immutableDeleteBlocked = true;

    mockGetBatches.mockResolvedValue([batch]);
    mockGetBatchEvents.mockResolvedValue([
      {
        id: "harvest-1",
        batch_id: batch.batch_id,
        event_type: "HARVEST",
        payload: { description: "Harvested" },
        immutable_hash: "hash-harvest",
        prev_hash: "",
        timestamp: "2026-03-25T10:00:00Z",
        created_at: "2026-03-25T10:00:00Z",
        user_id: "user-1",
      },
    ]);
    mockAppendEvent.mockResolvedValue(undefined);
    mockUpdateBatchStatus.mockResolvedValue(undefined);

    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
  });

  it("TC-LC-001 logs Planting event with required metadata", async () => {
    await openBatchOverview();
    fireEvent.change(getControlByLabelText("Event Type"), { target: { value: "Planting" } });
    fireEvent.change(getControlByLabelText("Seed Quantity"), { target: { value: "2 kg" } });
    fireEvent.change(getControlByLabelText("Field Location"), { target: { value: "Plot-A" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(mockAppendEvent).toHaveBeenCalled());
    const req = getLifecycleEventCall();
    expect(req.payload.lifecycle_event_type).toBe("Planting");
    expect(req.payload.seed_quantity).toBe("2 kg");
    expect(req.payload.field_location).toBe("Plot-A");
  });

  it("TC-LC-002 logs Growth Stage Update with selected stage", async () => {
    await openBatchOverview();
    fireEvent.change(getControlByLabelText("Event Type"), { target: { value: "Growth Stage Update" } });
    fireEvent.change(getControlByLabelText("Growth Stage"), { target: { value: "Vegetative" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(mockAppendEvent).toHaveBeenCalled());
    const req = getLifecycleEventCall();
    expect(req.payload.lifecycle_event_type).toBe("Growth Stage Update");
    expect(req.payload.growth_stage).toBe("Vegetative");
  });

  it("TC-LC-003 logs Fertilizer Application details", async () => {
    await openBatchOverview();
    fireEvent.change(getControlByLabelText("Event Type"), { target: { value: "Fertilizer Application" } });
    fireEvent.change(getControlByLabelText("Fertilizer Type"), { target: { value: "NPK" } });
    fireEvent.change(getControlByLabelText("Quantity (kg)"), { target: { value: "5" } });
    fireEvent.change(getControlByLabelText("Method"), { target: { value: "broadcast" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(mockAppendEvent).toHaveBeenCalled());
    const req = getLifecycleEventCall();
    expect(req.payload.fertilizer_type).toBe("NPK");
    expect(req.payload.quantity_kg).toBe("5");
    expect(req.payload.application_method).toBe("broadcast");
  });

  it("TC-LC-004 logs Irrigation event details", async () => {
    await openBatchOverview();
    fireEvent.change(getControlByLabelText("Event Type"), { target: { value: "Irrigation" } });
    fireEvent.change(getControlByLabelText("Water Source"), { target: { value: "Borewell" } });
    fireEvent.change(getControlByLabelText("Volume (L)"), { target: { value: "45" } });
    fireEvent.change(getControlByLabelText("Method"), { target: { value: "drip" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(mockAppendEvent).toHaveBeenCalled());
    const req = getLifecycleEventCall();
    expect(req.payload.lifecycle_event_type).toBe("Irrigation");
    expect(req.payload.water_source).toBe("Borewell");
    expect(req.payload.volume_liters).toBe("45");
    expect(req.payload.irrigation_method).toBe("drip");
  });

  it("TC-LC-005 marks pesticide event as requiring review", async () => {
    await openBatchOverview();
    fireEvent.change(getControlByLabelText("Event Type"), { target: { value: "Pesticide Treatment" } });
    fireEvent.change(getControlByLabelText("Chemical Name"), { target: { value: "TestChem" } });
    fireEvent.change(getControlByLabelText("Dosage"), { target: { value: "10 ml" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(mockAppendEvent).toHaveBeenCalled());
    const req = getLifecycleEventCall();
    expect(req.payload.requires_review).toBe(true);
    await waitFor(() => expect(mockUpdateBatchStatus).toHaveBeenCalledWith(batch.batch_id, "qa_pending"));
  });

  it("TC-LC-006 highlights missing lifecycle stages and completeness", async () => {
    await openBatchOverview();
    expect(screen.getByText(/Completeness:/)).toHaveTextContent("Completeness: 0%");
    const missing = screen.getByText(/Missing Lifecycle Data:/);
    expect(missing).toBeInTheDocument();
    expect(missing).toHaveTextContent("Planting");
  });

  it("TC-LC-007 blocks edit/delete attempts in immutability check", async () => {
    mockGetBatchEvents.mockResolvedValue([
      {
        id: "life-1",
        batch_id: batch.batch_id,
        event_type: "TRANSIT",
        payload: { lifecycle_event_type: "Planting", description: "Lifecycle Event: Planting" },
        immutable_hash: "hash-lifecycle",
        prev_hash: "hash-harvest",
        timestamp: "2026-03-25T12:00:00Z",
        created_at: "2026-03-25T12:00:00Z",
        user_id: "user-1",
      },
    ]);
    await openBatchOverview();
    fireEvent.click(screen.getByRole("button", { name: /Verify Immutability/i }));
    await waitFor(() =>
      expect(mockToastSuccess).toHaveBeenCalledWith(
        "Immutability verified: edit/delete attempts were blocked (403 equivalent)"
      )
    );
  });

  it("TC-LC-008 queues events in offline mode and syncs later", async () => {
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: false,
    });
    await openBatchOverview();
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(mockAppendEvent).not.toHaveBeenCalled();
    const queued = JSON.parse(localStorage.getItem("ayurchain_lifecycle_offline") || "[]");
    expect(queued.length).toBe(1);
  });

  it("TC-LC-009 appends IoT auto-generated event", async () => {
    await openBatchOverview();
    fireEvent.change(getControlByLabelText("deviceId"), { target: { value: "dev-1" } });
    fireEvent.change(getControlByLabelText("value"), { target: { value: "45" } });
    fireEvent.change(getControlByLabelText("sensorType"), { target: { value: "soil_moisture" } });
    fireEvent.click(screen.getByRole("button", { name: /Simulate POST/i }));

    await waitFor(() => expect(mockAppendEvent).toHaveBeenCalled());
    const req = getLifecycleEventCall();
    expect(req.payload.iot_auto_generated).toBe(true);
    expect(req.payload.iot_device_id).toBe("dev-1");
    expect(req.payload.iot_sensor_value).toBe("45");
  });

  it("TC-LC-010 exports lifecycle compliance report", async () => {
    const write = vi.fn();
    const print = vi.fn();
    const openSpy = vi.spyOn(window, "open").mockReturnValue({
      document: { write, close: vi.fn() },
      print,
    } as unknown as Window);

    await openBatchOverview();
    fireEvent.click(screen.getByRole("button", { name: /Export Compliance Report/i }));

    await waitFor(() => expect(openSpy).toHaveBeenCalled());
    expect(write).toHaveBeenCalled();
    expect(print).toHaveBeenCalled();
    openSpy.mockRestore();
  });
});
