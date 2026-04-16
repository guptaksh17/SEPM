const uuidv4 = () => Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);

export type Role = "Farmer" | "Supplier" | "Logistics" | "Regulatory Auditor" | "Other";

export interface UserCredentials {
  userId: string;
  role: Role;
  signature: string; // Used to simulate "signed digitally"
}

export interface Batch {
  batchId: string;
  currentOwnerId: string;
  status: "Active" | "Transfer Pending" | "Transferred";
}

export interface Transfer {
  transferId: string;
  batchId: string;
  fromPartyId: string;
  toPartyId: string;
  status: "PENDING" | "CONFIRMED" | "REJECTED";
  initiateTimestamp: number;
  initiateTxHash: string;
  confirmTimestamp?: number;
  confirmTxHash?: string;
  rejectReason?: string;
  notes?: string;
}

export interface AuditLog {
  logId: string;
  actorIdentity: string;
  timestamp: number;
  batchId: string;
  attemptedAction: string;
  details: string;
}

export class MockBlockchainCore {
  public batches: Record<string, Batch> = {};
  public transfers: Record<string, Transfer> = {};
  public auditLedger: AuditLog[] = [];

  private suspendedAccounts: Set<string> = new Set();
  private failedAttempts: Record<string, number> = {};
  private notificationSubscribers: Record<string, ((transfer: Transfer) => void)[]> = {};

  // Admin / Test setup methods
  public registerBatch(batch: Batch) {
    this.batches[batch.batchId] = batch;
  }

  public reset() {
    this.batches = {};
    this.transfers = {};
    this.auditLedger = [];
    this.suspendedAccounts = new Set();
    this.failedAttempts = {};
    this.notificationSubscribers = {};
  }

  // Helper validation
  private validateUser(credentials: UserCredentials) {
    if (this.suspendedAccounts.has(credentials.userId)) {
      throw new Error("Account suspended due to security policy violation");
    }
  }

  private validateSignature(signature: string) {
    // In our mock, a valid signature is just exactly the word "VALID_SIGNATURE"
    // or anything that doesn't include "TAMPERED" or "EXPIRED"
    if (signature.includes("TAMPERED") || signature.includes("EXPIRED") || signature === "INVALID") {
      throw new Error("401 Unauthorized: Signature validation failed");
    }
  }

  private logUnauthorizedAttempt(credentials: UserCredentials, batchId: string, action: string) {
    this.auditLedger.push({
      logId: uuidv4(),
      actorIdentity: credentials.userId,
      timestamp: Date.now(),
      batchId,
      attemptedAction: action,
      details: "Unauthorized attempt",
    });

    const attempts = (this.failedAttempts[credentials.userId] || 0) + 1;
    this.failedAttempts[credentials.userId] = attempts;

    if (attempts >= 3) {
      this.suspendedAccounts.add(credentials.userId);
      // "Platform admin receives security alert notification" could be handled here
    }
  }

  // TC-OT-001: Initiate Transfer
  public initiateTransfer(
    credentials: UserCredentials,
    batchId: string,
    toPartyId: string,
    notes: string
  ): { txHash: string; transferId: string } {
    this.validateUser(credentials);
    
    try {
      this.validateSignature(credentials.signature);
    } catch (e) {
      this.logUnauthorizedAttempt(credentials, batchId, "initiateTransfer");
      throw e;
    }

    const batch = this.batches[batchId];
    if (!batch) throw new Error("Batch not found");

    if (batch.currentOwnerId !== credentials.userId) {
      this.logUnauthorizedAttempt(credentials, batchId, "initiateTransfer");
      throw new Error("403 Forbidden: You are not the current owner of this batch");
    }

    const transferId = uuidv4();
    const txHash = `0xinit-${uuidv4().replace(/-/g, "")}`;

    const newTransfer: Transfer = {
      transferId,
      batchId,
      fromPartyId: credentials.userId,
      toPartyId,
      status: "PENDING",
      initiateTimestamp: Date.now(),
      initiateTxHash: txHash,
      notes,
    };

    this.transfers[transferId] = newTransfer;
    batch.status = "Transfer Pending";

    this.auditLedger.push({
      logId: uuidv4(),
      actorIdentity: credentials.userId,
      timestamp: Date.now(),
      batchId,
      attemptedAction: "initiateTransfer",
      details: "Transfer initiated successfully",
    });

    this.notifySubscribers(toPartyId, newTransfer);

    return { txHash, transferId };
  }

  // TC-OT-002: Receiver Confirms
  public confirmTransfer(
    credentials: UserCredentials,
    transferId: string
  ): { txHash: string } {
    this.validateUser(credentials);
    this.validateSignature(credentials.signature);

    const transfer = this.transfers[transferId];
    if (!transfer) throw new Error("Transfer not found");

    if (transfer.toPartyId !== credentials.userId) {
      throw new Error("403 Forbidden: You are not the receiver for this transfer");
    }

    if (transfer.status !== "PENDING") {
      throw new Error("Transfer is not in PENDING status");
    }

    const txHash = `0xconf-${uuidv4().replace(/-/g, "")}`;
    transfer.status = "CONFIRMED";
    transfer.confirmTimestamp = Date.now();
    transfer.confirmTxHash = txHash;

    const batch = this.batches[transfer.batchId];
    batch.currentOwnerId = transfer.toPartyId;
    batch.status = "Transferred";

    this.auditLedger.push({
      logId: uuidv4(),
      actorIdentity: credentials.userId,
      timestamp: Date.now(),
      batchId: transfer.batchId,
      attemptedAction: "confirmTransfer",
      details: "Transfer confirmed successfully",
    });

    return { txHash };
  }

  // TC-OT-004: Receiver Rejects
  public rejectTransfer(
    credentials: UserCredentials,
    transferId: string,
    reason: string
  ): { txHash: string } {
    this.validateUser(credentials);
    this.validateSignature(credentials.signature);

    const transfer = this.transfers[transferId];
    if (!transfer) throw new Error("Transfer not found");

    if (transfer.toPartyId !== credentials.userId) {
      throw new Error("403 Forbidden: You are not the receiver for this transfer");
    }

    if (transfer.status !== "PENDING") {
      throw new Error("Transfer is not in PENDING status");
    }

    const txHash = `0xrej-${uuidv4().replace(/-/g, "")}`;
    transfer.status = "REJECTED";
    transfer.confirmTimestamp = Date.now();
    transfer.confirmTxHash = txHash;
    transfer.rejectReason = reason;

    const batch = this.batches[transfer.batchId];
    batch.status = "Active"; // Ownership remains with Farmer/fromParty

    this.auditLedger.push({
      logId: uuidv4(),
      actorIdentity: credentials.userId,
      timestamp: Date.now(),
      batchId: transfer.batchId,
      attemptedAction: "rejectTransfer",
      details: `Transfer rejected: ${reason}`,
    });

    // We might also notify Farmer of rejection here

    return { txHash };
  }

  // TC-OT-008 & TC-OT-009: History Views
  public getTransferHistory(credentials: UserCredentials, batchId?: string): {
    transfers: Transfer[];
    auditLogs?: AuditLog[];
  } {
    this.validateUser(credentials);
    this.validateSignature(credentials.signature);

    let filteredTransfers = Object.values(this.transfers);
    if (batchId) {
      filteredTransfers = filteredTransfers.filter((t) => t.batchId === batchId);
    }

    // Sort chronologically
    filteredTransfers.sort((a, b) => a.initiateTimestamp - b.initiateTimestamp);

    if (credentials.role === "Regulatory Auditor") {
        let logs = this.auditLedger;
        if(batchId) {
            logs = logs.filter(l => l.batchId === batchId);
        }
      return {
        transfers: filteredTransfers,
        auditLogs: logs,
      };
    }

    // Farmer or others see only history involving them
    filteredTransfers = filteredTransfers.filter(
      (t) => t.fromPartyId === credentials.userId || t.toPartyId === credentials.userId
    );

    return {
      transfers: filteredTransfers,
    };
  }

  // TC-OT-010: Notification system
  public subscribeToPendingTransfers(userId: string, callback: (transfer: Transfer) => void) {
    if (!this.notificationSubscribers[userId]) {
      this.notificationSubscribers[userId] = [];
    }
    this.notificationSubscribers[userId].push(callback);
  }

  private notifySubscribers(userId: string, transfer: Transfer) {
    const subs = this.notificationSubscribers[userId];
    if (subs) {
      subs.forEach((cb) => cb(transfer));
    }
  }
}

export const mockBlockchain = new MockBlockchainCore();
