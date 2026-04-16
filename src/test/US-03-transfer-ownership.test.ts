import { describe, it, expect, beforeEach, vi } from "vitest";
import { MockBlockchainCore, UserCredentials, Batch, Transfer } from "../lib/mockBlockchain";

describe("US-03: Transfer Plant Ownership (Mock Blockchain)", () => {
  let blockchain: MockBlockchainCore;

  // Mock Users
  const farmer: UserCredentials = { userId: "user-farmer", role: "Farmer", signature: "VALID_SIGNATURE" };
  const supplierX: UserCredentials = { userId: "user-supplier-x", role: "Supplier", signature: "VALID_SIGNATURE" };
  const supplierY: UserCredentials = { userId: "user-supplier-y", role: "Supplier", signature: "VALID_SIGNATURE" };
  const logisticsY: UserCredentials = { userId: "user-logistics-y", role: "Logistics", signature: "VALID_SIGNATURE" };
  const auditor: UserCredentials = { userId: "user-auditor", role: "Regulatory Auditor", signature: "VALID_SIGNATURE" };

  const BATCH_ID = "batch-101";

  beforeEach(() => {
    blockchain = new MockBlockchainCore();
    // Register the initial batch owned by the Farmer
    blockchain.registerBatch({
      batchId: BATCH_ID,
      currentOwnerId: farmer.userId,
      status: "Active",
    });
  });

  describe("Happy Path Options", () => {
    let transferId: string;

    // TC-OT-001
    it("TC-OT-001: Initiate Transfer as Current Owner", () => {
      const result = blockchain.initiateTransfer(farmer, BATCH_ID, supplierX.userId, "Transfering half harvest");
      
      expect(result.txHash).toMatch(/^0xinit-/);
      transferId = result.transferId;

      const batch = blockchain.batches[BATCH_ID];
      expect(batch.status).toBe("Transfer Pending");
      
      const transfer = blockchain.transfers[transferId];
      expect(transfer.status).toBe("PENDING");
      expect(transfer.fromPartyId).toBe(farmer.userId);
      expect(transfer.toPartyId).toBe(supplierX.userId);
    });

    // TC-OT-002
    it("TC-OT-002: Receiver Confirms Transfer", () => {
      // First initiate
      const { transferId } = blockchain.initiateTransfer(farmer, BATCH_ID, supplierX.userId, "Transfering half harvest");
      
      // Then confirm as receiver
      const result = blockchain.confirmTransfer(supplierX, transferId);
      
      expect(result.txHash).toMatch(/^0xconf-/);

      const batch = blockchain.batches[BATCH_ID];
      expect(batch.status).toBe("Transferred");
      expect(batch.currentOwnerId).toBe(supplierX.userId); // Ownership transferred!

      const transfer = blockchain.transfers[transferId];
      expect(transfer.status).toBe("CONFIRMED");
      expect(transfer.confirmTimestamp).toBeDefined();
    });

    // TC-OT-003
    it("TC-OT-003: Multi-Hop Transfer Chain", () => {
      // Hop 1: Farmer -> Supplier X
      const res1 = blockchain.initiateTransfer(farmer, BATCH_ID, supplierX.userId, "To supplier");
      blockchain.confirmTransfer(supplierX, res1.transferId);

      // Verify Supplier X is owner
      expect(blockchain.batches[BATCH_ID].currentOwnerId).toBe(supplierX.userId);

      // Hop 2: Supplier X -> Logistics Y
      const res2 = blockchain.initiateTransfer(supplierX, BATCH_ID, logisticsY.userId, "To logistics");
      blockchain.confirmTransfer(logisticsY, res2.transferId);

      // Verify Logistics Y is owner
      expect(blockchain.batches[BATCH_ID].currentOwnerId).toBe(logisticsY.userId);

      // Query history
      const history = blockchain.getTransferHistory(auditor, BATCH_ID);
      expect(history.transfers.length).toBe(2);
      expect(history.transfers[0].fromPartyId).toBe(farmer.userId);
      expect(history.transfers[0].toPartyId).toBe(supplierX.userId);
      expect(history.transfers[1].fromPartyId).toBe(supplierX.userId);
      expect(history.transfers[1].toPartyId).toBe(logisticsY.userId);
    });
  });

  describe("Rejection and Security Rules", () => {
    // TC-OT-004
    it("TC-OT-004: Receiver Rejects Transfer", () => {
      const { transferId } = blockchain.initiateTransfer(farmer, BATCH_ID, supplierX.userId, "Sending harvest");

      const result = blockchain.rejectTransfer(supplierX, transferId, "Incorrect batch quantity");

      expect(result.txHash).toMatch(/^0xrej-/);
      
      const transfer = blockchain.transfers[transferId];
      expect(transfer.status).toBe("REJECTED");
      expect(transfer.rejectReason).toBe("Incorrect batch quantity");

      // Verify ownership remains with Farmer
      const batch = blockchain.batches[BATCH_ID];
      expect(batch.status).toBe("Active");
      expect(batch.currentOwnerId).toBe(farmer.userId);
    });

    // TC-OT-005
    it("TC-OT-005: Non-Owner Attempts to Initiate Transfer", () => {
      // Supplier Y tries to transfer Farmer's batch
      expect(() => {
        blockchain.initiateTransfer(supplierY, BATCH_ID, logisticsY.userId, "Stealing batch");
      }).toThrowError("403 Forbidden: You are not the current owner of this batch");

      // Verify transfer not created
      expect(Object.keys(blockchain.transfers).length).toBe(0);

      // Verify audit log has the attempt
      const logs = blockchain.auditLedger;
      const attemptList = logs.filter(l => l.actorIdentity === supplierY.userId && l.attemptedAction === "initiateTransfer");
      expect(attemptList.length).toBe(1);
    });

    // TC-OT-006
    it("TC-OT-006: Repeated Unauthorized Attempts Trigger Suspension", () => {
      // Attempt 1
      expect(() => blockchain.initiateTransfer(supplierY, BATCH_ID, logisticsY.userId, "")).toThrow();
      // Attempt 2
      expect(() => blockchain.initiateTransfer(supplierY, BATCH_ID, logisticsY.userId, "")).toThrow();
      // Attempt 3 triggers suspension
      expect(() => blockchain.initiateTransfer(supplierY, BATCH_ID, logisticsY.userId, "")).toThrow();

      // Subsequent attempt gives account suspended error
      expect(() => blockchain.initiateTransfer(supplierY, BATCH_ID, logisticsY.userId, "")).toThrowError("Account suspended due to security policy violation");
    });

    // TC-OT-007
    it("TC-OT-007: Transfer with Invalid Signature Rejected", () => {
      const tamperedCreds = { ...farmer, signature: "TAMPERED_SIG" };
      
      expect(() => {
        blockchain.initiateTransfer(tamperedCreds, BATCH_ID, supplierX.userId, "");
      }).toThrowError("401 Unauthorized: Signature validation failed");

      // Audit logged, blockchain state untouched
      expect(Object.keys(blockchain.transfers).length).toBe(0);
      const attemptList = blockchain.auditLedger.filter(l => l.actorIdentity === farmer.userId && l.attemptedAction === "initiateTransfer");
      expect(attemptList.length).toBe(1);
    });
  });

  describe("History and Notifications", () => {
    // Setup some data for history
    beforeEach(() => {
      // Simulate an unauthorized attempt
      try {
        blockchain.initiateTransfer(supplierY, BATCH_ID, logisticsY.userId, "Fake");
      } catch (e) {}

      // Valid transfer 1
      const res1 = blockchain.initiateTransfer(farmer, BATCH_ID, supplierX.userId, "Valid");
      blockchain.confirmTransfer(supplierX, res1.transferId);

      // Valid transfer 2
      const res2 = blockchain.initiateTransfer(supplierX, BATCH_ID, logisticsY.userId, "Valid 2");
      blockchain.confirmTransfer(logisticsY, res2.transferId);
    });

    // TC-OT-008
    it("TC-OT-008: View Full Chain of Custody for a Batch", () => {
      const history = blockchain.getTransferHistory(auditor, BATCH_ID);
      
      // All confirmed transfers
      expect(history.transfers.length).toBe(2);
      expect(history.transfers[0].fromPartyId).toBe(farmer.userId);
      expect(history.transfers[1].toPartyId).toBe(logisticsY.userId);

      // Audit logs visible for Auditor
      expect(history.auditLogs).toBeDefined();
      expect(history.auditLogs!.length).toBeGreaterThan(0);
      
      const unauthorizedLogs = history.auditLogs!.filter(l => l.details === "Unauthorized attempt");
      expect(unauthorizedLogs.length).toBe(1); // The one we triggered in beforeEach
    });

    // TC-OT-009
    it("TC-OT-009: Farmer Views Own Transfer History Only", () => {
      const history = blockchain.getTransferHistory(farmer, BATCH_ID);
      
      // Should see ONLY transfer involving farmer (Hop 1)
      expect(history.transfers.length).toBe(1);
      expect(history.transfers[0].fromPartyId).toBe(farmer.userId);
      expect(history.transfers[0].toPartyId).toBe(supplierX.userId);

      // Should not see raw audit/unauthorized logs
      expect(history.auditLogs).toBeUndefined();
    });

    // TC-OT-010
    it("TC-OT-010: Real-Time Notification for Incoming Transfer", () => {
      // We will create a fresh environment to test this standalone
      const localBlockchain = new MockBlockchainCore();
      localBlockchain.registerBatch({ batchId: "batch-202", currentOwnerId: farmer.userId, status: "Active" });

      const notificationCallback = vi.fn();
      localBlockchain.subscribeToPendingTransfers(supplierX.userId, notificationCallback);

      // Initiate transfer
      const { transferId } = localBlockchain.initiateTransfer(farmer, "batch-202", supplierX.userId, "Incoming load!");

      // Wait 5 seconds conceptually, but it's synchronous in our mock
      expect(notificationCallback).toHaveBeenCalledTimes(1);

      const receivedTransfer = notificationCallback.mock.calls[0][0];
      expect(receivedTransfer.transferId).toBe(transferId);
      expect(receivedTransfer.fromPartyId).toBe(farmer.userId);
      expect(receivedTransfer.status).toBe("PENDING");
    });
  });
});
