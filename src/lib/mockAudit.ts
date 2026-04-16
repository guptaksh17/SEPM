import { MockBlockchainCore, AuditLog } from "./mockBlockchain";

const genUUID = () => Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);

export interface LabCertificate {
  certificateId: string;
  batchId: string;
  signingAuthority: string;
  signature: string;
  expiryDate: number;
  signedAt: number;
  status?: "Valid" | "Invalid"; // determined dynamically
}

export interface MockPDFReport {
  title: string;
  generatedAt: number;
  batchId: string;
  provenanceData: any[];
  hashFooter: string;
  isTamperEvident: boolean;
}

export interface MockCSVExport {
  columns: string[];
  records: any[];
  filtersApplied: any;
}

export class MockAuditService {
  private blockchain: MockBlockchainCore;
  private certificates: Record<string, LabCertificate> = {};

  // For testing Date/Region filtering without a real DB
  public mockBatchRegionsAndDates: Record<string, { region: string; date: number }> = {};

  constructor(blockchain: MockBlockchainCore) {
    this.blockchain = blockchain;
  }

  // Helper for test setup
  public registerCertificate(cert: LabCertificate) {
    this.certificates[cert.certificateId] = cert;
  }

  // 1. Batch Search by ID - Full Provenance Trail
  public searchBatchFullProvenance(batchId: string) {
    const batch = this.blockchain.batches[batchId];
    if (!batch) return { status: "No Records Found" };

    const transfers = Object.values(this.blockchain.transfers).filter(t => t.batchId === batchId);
    
    // Fetch certificates for this batch
    const certs = Object.values(this.certificates).filter(c => c.batchId === batchId);

    return {
      status: "Found",
      data: {
        batch,
        transfers,
        certificates: certs,
        // Auditors see full trails, mock returning a combination of objects
        provenanceTrail: [...transfers, ...certs] 
      }
    };
  }

  // 2. Non-Compliant Batch – Tamper-Evident PDF Report Generation
  public generateComplianceReport(batchId: string): MockPDFReport {
    const data = this.searchBatchFullProvenance(batchId);
    if (data.status === "No Records Found") throw new Error("Cannot generate PDF for missing batch");

    return {
      title: `Compliance Report - Batch ${batchId}`,
      generatedAt: Date.now(),
      batchId,
      provenanceData: data.data?.provenanceTrail || [],
      // Mocking a blockchain hash footer for verification
      hashFooter: `0xPDFHASH-${genUUID()}`,
      isTamperEvident: true
    };
  }

  // 3. Unauthorized Modification Attempt
  public modifyBatchRecord(batchId: string, role: string, payload: any) {
    // Audit Role is explicitly read-only.
    if (role === "Regulatory Auditor") {
      this.blockchain.auditLedger.push({
        logId: genUUID(),
        actorIdentity: `UserRole[${role}]`,
        timestamp: Date.now(),
        batchId,
        attemptedAction: "Direct DB Modification",
        details: "Access Denied: Read-only API"
      });
      throw new Error("Access Denied");
    }
    // Proceed if authorized
    return { status: "Modified" };
  }

  // 4. Date & Region Filter – Batch List Export
  public exportFilteredBatches(regionStr: string, startDateObj: number, endDateObj: number): MockCSVExport {
    // Mocking finding matching batches in our region map
    const matchingBatches = [];
    
    for (const [batchId, meta] of Object.entries(this.mockBatchRegionsAndDates)) {
      if (
        meta.region === regionStr &&
        meta.date >= startDateObj &&
        meta.date <= endDateObj
      ) {
        matchingBatches.push({ batchId, ...meta });
      }
    }

    return {
      columns: ["Batch ID", "Region", "Registration Date"],
      records: matchingBatches,
      filtersApplied: { region: regionStr, start: startDateObj, end: endDateObj }
    };
  }

  // 5. Digital Signature Verification for Lab Certificates
  public verifyLabCertificate(certId: string) {
    const cert = this.certificates[certId];
    if (!cert) throw new Error("Certificate not found");

    // Standard check: valid signature word and not expired
    const isSignatureValid = !cert.signature.includes("TAMPERED") && cert.signature !== "INVALID";
    const isNotExpired = cert.expiryDate > Date.now();

    if (isSignatureValid && isNotExpired) {
      cert.status = "Valid";
    } else {
      cert.status = "Invalid";
    }

    return {
      status: cert.status,
      signingAuthority: cert.signingAuthority,
      signedAt: cert.signedAt
    };
  }

  // 6. Role Enforcement – Export Certification Body Access
  public assertRoleAccess(role: string, requestedResource: "PROVENANCE" | "INTERNAL_MANU_DATA" | "CONFIG") {
    if (role === "Export Certification Body") {
      if (requestedResource === "INTERNAL_MANU_DATA" || requestedResource === "CONFIG") {
        throw new Error("Access Denied: Internal data restricted");
      }
      return true; // "User should be able to view provenance..."
    }
    return true; // other roles passed mock
  }
}
