import { MockBlockchainCore, Batch, Transfer } from "./mockBlockchain";

export interface QRCodeData {
  payload: string;
  batchId: string;
  status: "VALID" | "REVOKED";
}

export type ScanRole = "Consumer" | "Inspector" | "Manufacturer";

export interface BatchScanResult {
  batchId: string;
  origin: string;
  currentOwnerId: string;
  status: string;
  transferHistoryCount: number;
  lifecycleEvents: string[];
  
  // Role specific data
  manufacturerInternalNotes?: string;
  inspectorComplianceStatus?: string;
}

export class MockQRScanner {
  private registeredQRs: Record<string, QRCodeData> = {};
  private blockchain: MockBlockchainCore;

  constructor(blockchain: MockBlockchainCore) {
    this.blockchain = blockchain;
  }

  // Helper for tests to register a code
  public registerQRCode(payload: string, batchId: string, status: "VALID" | "REVOKED" = "VALID") {
    this.registeredQRs[payload] = { payload, batchId, status };
  }

  // Simulating the 3-second fetch time internally via promise (optional, can be synchronous for unit tests)
  // For the sake of fast Vitest execution, we'll keep it mostly synchronous but return a promise
  public async scanQRCode(qrPayload: string, userRole: ScanRole): Promise<BatchScanResult> {
    // TC-002: Invalid QR Code — Error Handling
    const qrData = this.registeredQRs[qrPayload];
    if (!qrData) {
      throw new Error("QR code not recognized. Please try again.");
    }

    // TC-003: Expired / Revoked QR Code 
    if (qrData.status === "REVOKED") {
      throw new Error("QR code is no longer valid. User is advised to contact the manufacturer.");
    }

    // Simulated network delay as requested in TC-001 ("within 3 seconds")
    // We use a small delay in tests to prove it's asynchronous
    await new Promise(resolve => setTimeout(resolve, 10));

    // Fetch batch details from the MockBlockchainCore
    const batch = this.blockchain.batches[qrData.batchId];
    if (!batch) {
      throw new Error("Batch data corrupted or missing.");
    }

    // Get transfers (simulating retrieving history without strict role checking just for building the view)
    // In a real app we'd bypass the UI-level role checks of `getTransferHistory` if the QR is valid
    const allTransfers = Object.values(this.blockchain.transfers).filter(t => t.batchId === qrData.batchId);

    // Build the core data that MUST be identical across roles
    const result: BatchScanResult = {
      batchId: batch.batchId,
      // Hardcoded mock origin for demonstration
      origin: "Farm Origin: Block A, Nature Valley",
      currentOwnerId: batch.currentOwnerId,
      status: batch.status,
      transferHistoryCount: allTransfers.length,
      lifecycleEvents: [
        "Planted: Jan 1",
        "Harvested: Mar 10",
        `Ownership Transferred ${allTransfers.length} times`
      ],
    };

    // TC-004: Consistent Data Across Multiple Stakeholder Roles
    // We add role-specific views on top of the consistent core data
    if (userRole === "Manufacturer") {
      result.manufacturerInternalNotes = "Internal QC passed. Formulated into Product XYZ.";
    }

    if (userRole === "Inspector") {
      result.inspectorComplianceStatus = "Compliance Level: Organic Certified A+";
    }

    return result;
  }
}
