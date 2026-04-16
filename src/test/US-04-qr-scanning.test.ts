import { describe, it, expect, beforeEach } from "vitest";
import { MockBlockchainCore, UserCredentials, Batch } from "../lib/mockBlockchain";
import { MockQRScanner, ScanRole, BatchScanResult } from "../lib/mockQRScanner";

describe("US-04: QR Code Scanning and Data Visualization (Mock Scanner)", () => {
  let blockchain: MockBlockchainCore;
  let qrScanner: MockQRScanner;

  const BATCH_ID = "batch-xyz-987";
  const VALID_QR_CODE = "https://nature-chain-trace.app/qr/v1/batch-xyz-987-auth-token";
  const REVOKED_QR_CODE = "https://nature-chain-trace.app/qr/v1/revoked-auth-token";
  const INVALID_QR_CODE = "random-string-not-a-qr";

  beforeEach(() => {
    blockchain = new MockBlockchainCore();
    qrScanner = new MockQRScanner(blockchain);

    // Initial Database Setup (Blockchain)
    blockchain.registerBatch({
      batchId: BATCH_ID,
      currentOwnerId: "user-farmer",
      status: "Active",
    });

    // Populate transfers to simulate supply chain lifecycle data
    const farmer: UserCredentials = { userId: "user-farmer", role: "Farmer", signature: "VALID_SIGNATURE" };
    const supplierX: UserCredentials = { userId: "user-supplier-x", role: "Supplier", signature: "VALID_SIGNATURE" };
    
    const { transferId } = blockchain.initiateTransfer(farmer, BATCH_ID, supplierX.userId, "Half harvest");
    blockchain.confirmTransfer(supplierX, transferId);

    // Setup QR Mapping (Scanner configuration)
    qrScanner.registerQRCode(VALID_QR_CODE, BATCH_ID, "VALID");
    qrScanner.registerQRCode(REVOKED_QR_CODE, BATCH_ID, "REVOKED");
  });

  // TC-001
  it("TC-001: Valid QR Code — Successful Batch Retrieval", async () => {
    // Measure response time (should be < 3 seconds)
    const startTime = Date.now();
    
    const result = await qrScanner.scanQRCode(VALID_QR_CODE, "Consumer");
    
    const endTime = Date.now();
    expect(endTime - startTime).toBeLessThan(3000); // within 3 seconds 

    // Visualisation Data Expects
    expect(result).toBeDefined();
    expect(result.batchId).toBe(BATCH_ID);
    expect(result.transferHistoryCount).toBe(1); // 1 transfer in our beforeEach setup
    expect(result.origin).toBe("Farm Origin: Block A, Nature Valley"); 
    expect(result.lifecycleEvents.length).toBeGreaterThan(0);
  });

  // TC-002
  it("TC-002: Invalid QR Code — Error Handling", async () => {
    await expect(
      qrScanner.scanQRCode(INVALID_QR_CODE, "Consumer")
    ).rejects.toThrow("QR code not recognized. Please try again.");
  });

  // TC-003
  it("TC-003: Expired / Revoked QR Code", async () => {
    await expect(
      qrScanner.scanQRCode(REVOKED_QR_CODE, "Consumer")
    ).rejects.toThrow("QR code is no longer valid. User is advised to contact the manufacturer.");
  });

  // TC-004
  it("TC-004: Consistent Data Across Multiple Stakeholder Roles", async () => {
    // Simulate 3 roles scanning the identical valid token
    const consumerResult = await qrScanner.scanQRCode(VALID_QR_CODE, "Consumer");
    const inspectorResult = await qrScanner.scanQRCode(VALID_QR_CODE, "Inspector");
    const manufacturerResult = await qrScanner.scanQRCode(VALID_QR_CODE, "Manufacturer");

    // "All three roles see identical, tamper-proof core batch data"
    const _extractCoreData = (res: BatchScanResult) => ({
      batchId: res.batchId,
      origin: res.origin,
      transferCount: res.transferHistoryCount,
      events: res.lifecycleEvents
    });

    const consumerCore = _extractCoreData(consumerResult);
    const inspectorCore = _extractCoreData(inspectorResult);
    const manufacturerCore = _extractCoreData(manufacturerResult);

    expect(consumerCore).toEqual(inspectorCore);
    expect(inspectorCore).toEqual(manufacturerCore);

    // "Role-specific views may show additional data"
    expect(consumerResult.manufacturerInternalNotes).toBeUndefined();
    expect(consumerResult.inspectorComplianceStatus).toBeUndefined();

    expect(inspectorResult.inspectorComplianceStatus).toBeDefined(); // Only Inspector
    expect(inspectorResult.manufacturerInternalNotes).toBeUndefined();

    expect(manufacturerResult.manufacturerInternalNotes).toBeDefined(); // Only Manufacturer
    expect(manufacturerResult.inspectorComplianceStatus).toBeUndefined();
  });
});
