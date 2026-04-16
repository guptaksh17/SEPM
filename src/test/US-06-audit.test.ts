import { describe, it, expect, beforeEach } from "vitest";
import { MockBlockchainCore } from "../lib/mockBlockchain";
import { MockAuditService, LabCertificate } from "../lib/mockAudit";

describe("US-06: Regulatory Audit Dashboard (Mock)", () => {
  let blockchain: MockBlockchainCore;
  let auditDash: MockAuditService;

  const BATCH_ID = "batch-xyz-987";
  const REGULATOR_ROLE = "Regulatory Auditor";
  const EXPORT_CB_ROLE = "Export Certification Body";

  beforeEach(() => {
    blockchain = new MockBlockchainCore();
    auditDash = new MockAuditService(blockchain);

    // Initial Registration
    blockchain.registerBatch({
      batchId: BATCH_ID,
      currentOwnerId: "user-farmer",
      status: "Active",
    });

    // Populate Transer history to mock full trail
    const farmer = { userId: "user-farmer", role: "Farmer", signature: "VALID" } as any;
    const { transferId } = blockchain.initiateTransfer(farmer, BATCH_ID, "supplier-x", "Initial dispatch");
    blockchain.confirmTransfer({ userId: "supplier-x", role: "Supplier", signature: "VALID"} as any, transferId);

    // Register valid lab certificate
    const validCert: LabCertificate = {
      certificateId: "cert-001",
      batchId: BATCH_ID,
      signingAuthority: "AYUSH Lab 1",
      signature: "VALID_SIGNATURE_0xABC",
      signedAt: Date.now() - 100000,
      expiryDate: Date.now() + 100000 * 365,
    };
    auditDash.registerCertificate(validCert);
  });

  // TC-1: Batch Search by ID
  it("TC-RA-001: Batch Search returns Full Provenance Trail Display", () => {
    // A valid batch with a transfer history and certificate
    const result = auditDash.searchBatchFullProvenance(BATCH_ID);
    
    expect(result.status).toBe("Found");
    expect(result.data?.batch.batchId).toBe(BATCH_ID);
    expect(result.data?.transfers.length).toBe(1); // One transfer simulated in beforeEach
    expect(result.data?.certificates.length).toBe(1); // One lab certificate

    // Ensure combining trails functionality is returning populated array
    expect(result.data?.provenanceTrail.length).toBe(2);

    // Invalid batch test
    const invalidResult = auditDash.searchBatchFullProvenance("UNKNOWN_BATCH_404");
    expect(invalidResult.status).toBe("No Records Found");
  });

  // TC-2: Non-Compliant Batch - PDF Report Generation
  it("TC-RA-002: Tamper-Evident PDF Report Generation generates securely", () => {
    // Generate compliance report
    const pdfReport = auditDash.generateComplianceReport(BATCH_ID);

    // Properties matched expected Output
    expect(pdfReport.title).toContain("Compliance Report");
    expect(pdfReport.isTamperEvident).toBe(true);
    
    // Assert blockchain hash footer 
    expect(pdfReport.hashFooter).toMatch(/^0xPDFHASH-/);

    // Verify PDF contains provenance payload
    expect(pdfReport.provenanceData).toBeDefined();
    expect(pdfReport.provenanceData.length).toBeGreaterThan(0);
  });

  // TC-3: Unauthorized Modification Attempt
  it("TC-RA-003: Unauthorized Modification Attempt triggers Access Rejection & Audit Log", () => {
    // Attempt modification as a Regulator (Read-Only)
    expect(() => {
        auditDash.modifyBatchRecord(BATCH_ID, REGULATOR_ROLE, { newStatus: "APPROVED" });
    }).toThrowError("Access Denied");

    // Assert audit ledger logged it
    const logs = blockchain.auditLedger.filter(l => 
        l.attemptedAction === "Direct DB Modification" && 
        l.details.includes("Access Denied")
    );
    expect(logs.length).toBe(1);
    expect(logs[0].actorIdentity).toBe(`UserRole[${REGULATOR_ROLE}]`);
  });

  // TC-4: Date & Region Filter
  it("TC-RA-004: Date & Region Filter exports correct Batch List", () => {
    // Map mock search logic data directly into mock class
    auditDash.mockBatchRegionsAndDates = {
        "batch-mock-1": { region: "Kerala", date: new Date("2026-01-01").getTime() },
        "batch-mock-2": { region: "TamilNadu", date: new Date("2026-02-01").getTime() },
        "batch-mock-3": { region: "Kerala", date: new Date("2026-03-01").getTime() }
    };

    const startDate = new Date("2025-12-01").getTime();
    const endDate = new Date("2026-02-15").getTime(); // Misses March 1st Kerala batch

    // Export using filters
    const csvExport = auditDash.exportFilteredBatches("Kerala", startDate, endDate);
    
    expect(csvExport.records.length).toBe(1); 
    expect(csvExport.records[0].batchId).toBe("batch-mock-1"); // Should accurately find the one!
    expect(csvExport.columns.includes("Region")).toBe(true);

    // Export checking 0 records empty logic
    const impossibleExport = auditDash.exportFilteredBatches("Mumbai", startDate, endDate);
    expect(impossibleExport.records.length).toBe(0);
  });

  // TC-5: Digital Signature Verification
  it("TC-RA-005: Digital Signature Verification for Lab Certificates fails tampering", () => {
    // Register tampered certificate
    const tamperedCert: LabCertificate = {
      certificateId: "cert-999",
      batchId: BATCH_ID,
      signingAuthority: "Fake Lab",
      signature: "TAMPERED_0xDEADBEEF",
      signedAt: Date.now() - 100000,
      expiryDate: Date.now() + 100000,
    };
    auditDash.registerCertificate(tamperedCert);
    
    // Valid check
    const validVerify = auditDash.verifyLabCertificate("cert-001");
    expect(validVerify.status).toBe("Valid");

    // Invalid check
    const invalidVerify = auditDash.verifyLabCertificate("cert-999");
    expect(invalidVerify.status).toBe("Invalid");

    // Expired check
    const expiredCert: LabCertificate = { 
      certificateId: "cert-expired", 
      batchId: BATCH_ID,
      signingAuthority: "Fake Lab",
      signature: "VALID_SIGNATURE_OK",
      signedAt: Date.now() - 100000,
      expiryDate: Date.now() - 1 
    };
    auditDash.registerCertificate(expiredCert);
    
    const expiredVerify = auditDash.verifyLabCertificate("cert-expired");
    expect(expiredVerify.status).toBe("Invalid");
  });

  // TC-6: Role Enforcement
  it("TC-RA-006: Role Enforcement Export Certification Body Access rules applied", () => {
    // Successful Access (Provenance)
    expect(auditDash.assertRoleAccess(EXPORT_CB_ROLE, "PROVENANCE")).toBe(true);

    // Rejected Access (Configuration / Internal Manufacturer Data)
    expect(() => {
        auditDash.assertRoleAccess(EXPORT_CB_ROLE, "INTERNAL_MANU_DATA");
    }).toThrowError("Access Denied: Internal data restricted");

    expect(() => {
        auditDash.assertRoleAccess(EXPORT_CB_ROLE, "CONFIG");
    }).toThrowError("Access Denied: Internal data restricted");
  });
});
