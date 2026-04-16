import { describe, it, expect, beforeEach } from "vitest";
import { MockBlockchainCore } from "../lib/mockBlockchain";
import { MockLogisticsService } from "../lib/mockLogistics";

describe("US-05: Logistics Handover & Chain of Custody Tracking (Mock)", () => {
  let blockchain: MockBlockchainCore;
  let logistics: MockLogisticsService;

  const BATCH_ID = "batch-xyz-987";
  const LOGISTICS_HANDLER_ID = "handler-mike";

  beforeEach(() => {
    blockchain = new MockBlockchainCore();
    logistics = new MockLogisticsService(blockchain);

    // Initial Registration
    blockchain.registerBatch({
      batchId: BATCH_ID,
      currentOwnerId: "user-farmer",
      status: "Active",
    });
  });

  // TC-1: QR Scan Pickup - Blockchain Custody Record Creation
  it("TC-LH-001: QR Scan Pickup creates custody event on blockchain", () => {
    const pickupGPS = { lat: 34.0522, lng: -118.2437, accuracy: 5 }; // Los Angeles GPS

    const result = logistics.recordPickup(BATCH_ID, LOGISTICS_HANDLER_ID, pickupGPS);
    expect(result.status).toBe("synced_onchain");
    
    // Check that blockchain recorded it immediately (simulating 5 second SLA)
    const logs = blockchain.auditLedger.filter(l => l.batchId === BATCH_ID && l.attemptedAction === "pickup_event");
    expect(logs.length).toBe(1);
    
    const parsedDetails = JSON.parse(logs[0].details);
    expect(parsedDetails.gps.lat).toBe(pickupGPS.lat);
    expect(parsedDetails.handlerId).toBe(LOGISTICS_HANDLER_ID);
    expect(parsedDetails.timestamp).toBeDefined();
  });

  // TC-2: IoT Temperature Breach - Anomaly Logging
  it("TC-LH-002: IoT Temperature Breach triggers manufacturer alert", () => {
    // Reading 28, threshold 25. Should trigger breach.
    const result = logistics.scanIoTSensor(BATCH_ID, "TEMPERATURE", 28, 25);
    
    expect(result.status).toBe("anomaly_logged");
    expect(result.alert).toBeDefined();
    
    // Assert alert details 
    expect(result.alert?.shipmentId).toBe(BATCH_ID);
    expect(result.alert?.currentReading).toBe(28);
    expect(result.alert?.thresholdBreached).toBe(25);

    // Check onchain record within simulated timeframe
    const logs = blockchain.auditLedger.filter(l => l.attemptedAction === "iot_anomaly_breach");
    expect(logs.length).toBe(1);
  });

  // TC-3: Dual-Party Delivery Confirmation
  it("TC-LH-003: Dual-Party Delivery Confirmation requires signatures", () => {
    const pickupGPS = { lat: 0, lng: 0, accuracy: 1 };
    const { event } = logistics.recordPickup(BATCH_ID, LOGISTICS_HANDLER_ID, pickupGPS);

    // Setup: Try with only one signature and expect failure
    expect(() => {
        logistics.confirmDelivery(event.eventId, "driver-sig-123", "");
    }).toThrowError("Both Driver and Warehouse signatures are required.");

    // Supply both
    const confirmedLeg = logistics.confirmDelivery(event.eventId, "driver-sig-abc", "warehouse-sig-xyz");
    expect(confirmedLeg.status).toBe("COMPLETED");
    expect(confirmedLeg.driverSignature).toBe("driver-sig-abc");
    expect(confirmedLeg.warehouseSignature).toBe("warehouse-sig-xyz");

    // Check dual signatures pushed array to blockchain
    const logs = blockchain.auditLedger.filter(l => l.attemptedAction === "dual_signed_delivery");
    expect(logs.length).toBe(1);
  });

  // TC-4: Offline Event Logging - Queue & Sync on Reconnection
  it("TC-LH-004: Offline Event Logging queues locally and syncs chronologically", () => {
    // 1. Disable connectivity simulation
    const pickupEvent = logistics.recordPickup(BATCH_ID, LOGISTICS_HANDLER_ID, {lat: 0, lng: 0, accuracy: 5}, true);
    
    // Validate queued locally 
    expect(pickupEvent.status).toBe("queued_locally");
    
    // Nothing pushed yet!
    const logsBeforeSync = blockchain.auditLedger.filter(l => l.attemptedAction === "pickup_event");
    expect(logsBeforeSync.length).toBe(0);

    // 2. Re-enable & Sync
    const syncedArray = logistics.syncOfflineEvents();
    
    expect(syncedArray.length).toBe(1);
    
    const logsAfterSync = blockchain.auditLedger.filter(l => l.attemptedAction === "offline_sync");
    expect(logsAfterSync.length).toBe(1);

    // Ensure timestamp was originally preserved from offline moment
    const offlineTimestamp = pickupEvent.event.timestamp;
    const syncedTimestamp = JSON.parse(logsAfterSync[0].details).timestamp;
    expect(offlineTimestamp).toBe(syncedTimestamp);
  });

  // TC-5: GPS Auto-Capture Accuracy at Transit Checkpoints
  it("TC-LH-005: GPS Checkpoints fall back on poor accuracy", () => {
    // Good accuracy (e.g., 6 meters)
    const goodGps = { lat: 40.7128, lng: -74.0060, accuracy: 6 };
    const goodEvent = logistics.logTransitCheckpoint(BATCH_ID, goodGps);
    expect(goodEvent.gps.lat).toBe(40.7128); // Embedded successfully

    // Poor logic (e.g., 15 meters) -> Simulation triggers fallback location
    const poorGps = { lat: 40.7128, lng: -74.0060, accuracy: 15 };
    const poorEvent = logistics.logTransitCheckpoint(BATCH_ID, poorGps);
    expect(poorEvent.gps.lat).toBe(0.0); // Verifying fallback triggered
  });

  // TC-6: Out-of-Range Humidity
  it("TC-LH-006: Out-of-Range Humidity logs independent anomaly alert", () => {
     // Configured thresholds: Humidity > 70%
    const validReading = logistics.scanIoTSensor(BATCH_ID, "HUMIDITY", 60, 70);
    expect(validReading.status).toBe("within_acceptable_range"); // No event

    const breachReading = logistics.scanIoTSensor(BATCH_ID, "HUMIDITY", 85, 70);
    expect(breachReading.status).toBe("anomaly_logged");
    expect(breachReading.alert?.deliveryMethod).toContain("email");
  });
});
