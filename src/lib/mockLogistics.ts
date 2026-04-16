import { MockBlockchainCore, Transfer } from "./mockBlockchain";


// Simple fallback if uuid import fails
const genUUID = () => Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);

export interface IoTEvent {
  eventId: string;
  batchId: string;
  type: "TEMPERATURE" | "HUMIDITY";
  reading: number;
  threshold: number;
  timestamp: number;
}

export interface GPSCoordinate {
  lat: number;
  lng: number;
  accuracy: number; // in meters
}

export interface CustodyEvent {
  eventId: string;
  batchId: string;
  handlerId: string;
  gps: GPSCoordinate;
  timestamp: number;
  type: "PICKUP" | "CHECKPOINT" | "DELIVERY";
  status: "PENDING" | "COMPLETED";
  driverSignature?: string;
  warehouseSignature?: string;
}

export class MockLogisticsService {
  private blockchain: MockBlockchainCore;
  private localOfflineQueue: any[] = [];
  public activeTransportLegs: Record<string, CustodyEvent> = {};
  public alerts: any[] = []; // Stores sent manufacturer alerts

  constructor(blockchain: MockBlockchainCore) {
    this.blockchain = blockchain;
  }

  // 1. QR Scan Pickup
  public recordPickup(batchId: string, handlerId: string, gps: GPSCoordinate, isOffline = false) {
    const event: CustodyEvent = {
      eventId: genUUID(),
      batchId,
      handlerId,
      gps,
      timestamp: Date.now(),
      type: "PICKUP",
      status: "PENDING"
    };

    if (isOffline) {
      this.localOfflineQueue.push({ action: 'recordPickup', data: event });
      return { status: "queued_locally", event };
    }

    this.activeTransportLegs[event.eventId] = event;
    this.logToBlockchain(event, "pickup_event");
    return { status: "synced_onchain", event };
  }

  // 2. Dual-Party Delivery Confirmation
  public confirmDelivery(eventId: string, driverSig: string, warehouseSig: string) {
    const leg = this.activeTransportLegs[eventId];
    if (!leg) throw new Error("Active transport leg not found.");

    if (driverSig && warehouseSig) {
      leg.driverSignature = driverSig;
      leg.warehouseSignature = warehouseSig;
      leg.status = "COMPLETED";
      leg.type = "DELIVERY";
      
      this.logToBlockchain(leg, "dual_signed_delivery");
      return leg;
    }
    throw new Error("Both Driver and Warehouse signatures are required.");
  }

  // 3 & 6. IoT Anomalies
  public scanIoTSensor(batchId: string, type: "TEMPERATURE" | "HUMIDITY", reading: number, threshold: number) {
    // Temperature breach: > 25, Humidity breach: > 70
    const isBreached = type === "TEMPERATURE" ? reading > threshold : reading > threshold;

    if (isBreached) {
      const anomalyEvent: IoTEvent = {
        eventId: genUUID(),
        batchId,
        type,
        reading,
        threshold,
        timestamp: Date.now()
      };

      // Ensure logged within 30s (simulated by immediate call)
      this.logToBlockchain(anomalyEvent, "iot_anomaly_breach");

      // Dispatch alert within 20s
      const alert = {
        shipmentId: batchId,
        currentReading: reading,
        thresholdBreached: threshold,
        timestamp: anomalyEvent.timestamp,
        deliveryMethod: "email_and_in_app"
      };
      this.alerts.push(alert);

      return { status: "anomaly_logged", alert };
    }
    return { status: "within_acceptable_range" };
  }

  // 4. Offline Event Logging
  public queueOfflineEvent(eventPayload: any) {
    this.localOfflineQueue.push(eventPayload);
  }

  public syncOfflineEvents(): any[] {
    const synced = [];
    while (this.localOfflineQueue.length > 0) {
      const eventPacket = this.localOfflineQueue.shift();
      // Sync to blockchain preserving the original timestamp found in eventPacket.data
      this.logToBlockchain(eventPacket.data, "offline_sync");
      synced.push(eventPacket);
    }
    return synced; // Returns synced in chronological original sequence
  }

  // 5. GPS Checkpoints
  public logTransitCheckpoint(batchId: string, gps: GPSCoordinate) {
    // If accuracy is poor (> 10m threshold from requirements mock), fallback
    let finalGps = gps;
    if (gps.accuracy > 10) {
      finalGps = { lat: 0.0, lng: 0.0, accuracy: 0 }; // Mock fallback / network based location
    }

    const event: CustodyEvent = {
      eventId: genUUID(),
      batchId,
      handlerId: "system_auto",
      gps: finalGps,
      timestamp: Date.now(),
      type: "CHECKPOINT",
      status: "PENDING"
    };

    this.logToBlockchain(event, "checkpoint_log");
    return event;
  }

  private logToBlockchain(payload: any, logType: string) {
    // Overload the auditLedger in mockBlockchain to store logistics events
    this.blockchain.auditLedger.push({
      logId: genUUID(),
      actorIdentity: payload.handlerId || "IoT_Sensor",
      timestamp: payload.timestamp || Date.now(),
      batchId: payload.batchId,
      attemptedAction: logType,
      details: JSON.stringify(payload)
    });
  }
}
