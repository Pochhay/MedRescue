# MedRescue Pharmaceutical Regulatory & Compliance Specifications

**Phase:** Phase 1 (Research & Planning)  
**Status:** Locked Specification for Implementation & Testing  

---

## 1. Scope & Eligible Product Governance

MedRescue operates strictly as a clearance channel for non-prescription healthcare goods. The platform operates on a **BOPIS (Buy Online, Pick Up In Store)** model to prevent cold-chain failures and shipping compliance liabilities.

### 1.1 Permitted Categories
* **Oral OTC Medication:** Non-prescription analgesics, antipyretics, antihistamines, antacids, vitamins, and electrolyte powders.
* **Ophthalmic & Otic (OTC):** Sterile saline eye drops, lubricating artificial tears, cerumenolytic ear drops.
* **Dermatological & Cosmeceuticals:** OTC hydrocortisone (0.5%–1%), topical antifungals, antiseptic creams, medicated cleansers, and broad-spectrum sunscreens.
* **Packaged First-Aid & Medical Supplies:** Bandages, sterile gauze, non-medicated adhesive tape, surgical dressings, and single-use saline ampoules.

---

## 2. Prohibited Substance Blacklist

Any listing matching prohibited criteria is rejected at ingestion. If flagged post-ingestion, the listing is delisted instantly and an admin audit flag is raised.

### 2.1 Explicitly Banned Classifications
1. **Prescription-Only Drugs (Rx):**
   * Systemic antibiotics and antivirals (e.g., Amoxicillin, Azithromycin, Ciprofloxacin) to prevent antimicrobial resistance (AMR) proliferation.
   * Cardiovascular, antihypertensive, and antidiabetic agents (e.g., Amlodipine, Metformin, Lisinopril).
   * Systemic corticosteroids (e.g., Prednisone, Dexamethasone).
2. **Controlled Substances & Narcotics:**
   * Opioids and narcotic analgesics (e.g., Tramadol, Codeine, Morphine).
   * Benzodiazepines, sedatives, and hypnotics (e.g., Diazepam, Alprazolam, Zolpidem).
   * Central nervous system stimulants (e.g., Methylphenidate, Modafinil).
   * Pseudoephedrine-heavy compounds exceeding retail limit thresholds.
3. **Cold-Chain & Thermolabile Pharmaceuticals:**
   * Vaccines, insulin, biologics, and products requiring continuous 2°C–8°C refrigeration.
   * *Rationale:* High liability of protein denaturation / degradation during in-store pickup delays.
4. **Compounded Medications:**
   * Unsealed, extemporaneously compounded medications lacking manufacturer-sealed tamper-evident packaging.

---

## 3. Product Identifier & Drug Registry Mapping

To allow deployment across international standards while supporting regional healthcare authorities (e.g., US FDA vs. Cambodia Ministry of Health / ASEAN):

### 3.1 Dual-Identifier Schema
Each inventory listing must capture:
* `barcode`: Global Trade Item Number (GTIN-13 / EAN-13 / UPC-A). Primary key for POS barcode scanner.
* `registration_id`: Official healthcare authority registration number:
  * US Market: FDA NDC (National Drug Code, format `XXXXX-XXX-XX`).
  * Regional / Cambodia: MoH Registration Number (format `CAM-R-XXXXXX` or equivalent).
* `batch_lot`: Manufacturer batch identifier (mandatory for recall tracking).
* `expiry_date`: Absolute calendar expiration date (`YYYY-MM-DD`).

### 3.2 Synthetic Data & Seed Directory Architecture
For development, testing, and capstone demonstration without exposing confidential retail POS data:
* Platform generates synthetic catalog from FDA NDC Directory (OpenFDA dataset) combined with open-access OTC formularies.
* Mock dataset seeds 50,000 SKUs mapped across Categories A–D with realistic batch numbers and controlled expiration dates.

---

## 4. Pharmacy Liability & Counter Compliance

### 4.1 In-Store Handover Obligations
* **Tamper-Evident Seal Verification:** Counter staff must inspect physical packaging for intact tamper-evident seals before completing the digital handover.
* **Pharmacist Consultation Right:** Pharmacist retains full clinical discretion to void reservation and refuse handover if consumer displays contraindications or suspected misuse.
* **No Resale Policy:** MedRescue terms strictly prohibit commercial resale of purchased clearance items. Reservation limit $Q = 1$ enforces individual therapeutic consumption.

### 4.2 Regulatory Audit Ledger
PostgreSQL stores an append-only audit record for every fulfilled, expired, or voided reservation:
```sql
CREATE TABLE reservation_compliance_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id UUID NOT NULL,
    store_id UUID NOT NULL,
    listing_id UUID NOT NULL,
    product_name VARCHAR(255) NOT NULL,
    registration_id VARCHAR(50) NOT NULL,
    batch_lot VARCHAR(50) NOT NULL,
    expiry_date DATE NOT NULL,
    days_to_expiry_at_pickup INT NOT NULL,
    action VARCHAR(50) NOT NULL, -- 'FULFILLED', 'EXPIRED_RELEASED', 'STORE_VOIDED'
    pharmacist_id UUID,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
Audit logs remain immutable and cannot be deleted or mutated by store staff or customers.
