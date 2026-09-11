# MedRescue Algorithmic & Mathematical Specifications

**Phase:** Phase 1 (Research & Planning)  
**Status:** Locked Specification for Implementation & Testing  

---

## 1. Dynamic Markdown & Expiry Decay Model

### 1.1 Objective
Calculate real-time discount rate $D(\Delta t)$ based on remaining days to expiry $\Delta t$, maximizing liquidation velocity while protecting merchant margin.

### 1.2 Mathematical Formulation
Let:
* $\Delta t$: Remaining days until product expiration date ($\text{Expiry Date} - \text{Current Date}$).
* $\Delta t_{\text{safe}}$: Category-specific regulatory safety cutoff threshold (days).
* $\Delta t_{\text{window}}$: Operational discount horizon ($90\text{ days}$).
* $D_{\min}$: Base floor markdown ($0.20$ or $20\%$).
* $D_{\max}$: Maximum clearance ceiling markdown ($0.75$ or $75\%$).
* $\gamma$: Decay acceleration exponent ($1.8$).

#### Clamping Guardrail
To prevent negative-base fractional power errors (NaN) when $\Delta t > \Delta t_{\text{window}}$ or when $\Delta t < \Delta t_{\text{safe}}$:
$$\Delta t_{\text{clamped}} = \min(\Delta t_{\text{window}}, \max(\Delta t_{\text{safe}}, \Delta t))$$

#### Discount Function
$$D(\Delta t) = D_{\min} + (D_{\max} - D_{\min}) \cdot \left(1 - \frac{\Delta t_{\text{clamped}} - \Delta t_{\text{safe}}}{\Delta t_{\text{window}} - \Delta t_{\text{safe}}}\right)^\gamma$$

#### Listing Price Formulation
For base retail price $P_{\text{base}}$:
$$P_{\text{listing}} = P_{\text{base}} \cdot (1 - D(\Delta t))$$

### 1.3 Boundary Proofs & Test Vectors

| Condition | $\Delta t$ (days) | $\Delta t_{\text{safe}}$ | $D(\Delta t)$ Result | Expected Behavior |
|---|---|---|---|---|
| Far from expiry ($\ge 90\text{d}$) | $120$ | $30$ | $0.20$ ($20\%$) | Clamped to base discount $D_{\min}$ |
| Horizon boundary ($90\text{d}$) | $90$ | $30$ | $0.20$ ($20\%$) | Exact $D_{\min}$ |
| Mid-decay window | $60$ | $30$ | $0.347$ (~$35\%$) | Non-linear acceleration |
| Critical cutoff boundary | $30$ | $30$ | $0.75$ ($75\%$) | Exact maximum discount $D_{\max}$ |
| Safety violation ($\le \Delta t_{\text{safe}}$) | $29$ | $30$ | **DELIST** | Rejected by TSSG Gatekeeper |

---

## 2. Therapeutic Safety Shelf-Life Gatekeeper (TSSG)

### 2.1 Objective
Prevent listing or dispensing of any pharmaceutical product whose remaining shelf-life cannot guarantee complete, safe therapeutic consumption plus contingency storage.

### 2.2 Gatekeeper Equation
$$\Delta t_{\text{safe}} = (\text{Course Duration} \times Q) + \text{Safety Buffer}$$

Where:
* $Q$: Order quantity (Units). Platform enforces **$Q = 1$ per reservation** for near-expiry lines to avoid cumulative course overflow.
* $\text{Course Duration}$: Standard clinical treatment length.
* $\text{Safety Buffer}$: Regulatory margin for opened container degradation.

### 2.3 Regulatory Category Matrix

| Category ID | Category Name | Typical Products | Clinical Rationale | Mandatory $\Delta t_{\text{safe}}$ |
|---|---|---|---|---|
| **CAT-A** | Multi-Dose Oral OTC | Paracetamol, Ibuprofen, Antihistamines | 7–14 day acute course + consumer home storage buffer | **30 Days** |
| **CAT-B** | Ophthalmic & Otic Drops | Eye drops, Ear drops | Rapid microbial contamination risk 28 days post-seal puncture | **60 Days** |
| **CAT-C** | Topical & Cosmeceuticals | Hydrocortisone, Antifungal creams, Sunscreens | Emulsion separation and active ingredient oxidation | **14 Days** |
| **CAT-D** | Single-Dose Packaged Supplies | Bandages, Saline ampoules, First-aid wipes | Non-ingested / single-use sterile barrier preservation | **7 Days** |

### 2.4 State Transition Rules
* **Ingestion Gate:** If listing creation input has $\Delta t \le \Delta t_{\text{safe}}$, API rejects creation with error `ERR_TSSG_VIOLATION`.
* **Cron Delisting Gate:** Periodic worker flags active listings where $\Delta t \le \Delta t_{\text{safe}}$ and transitions status to `DELISTED_EXPIRED`.

---

## 3. Multi-Objective Geospatial Proximity Scoring Model

### 3.1 Objective
Rank matching deals for a customer located at coordinates $u(\text{lat}, \text{lng})$ within search radius $R$, optimizing for physical travel feasibility, economic savings, and store fulfillment dependability.

### 3.2 PostGIS Pre-Filtering Requirement
The scoring equation MUST NEVER be evaluated against the entire database. Spatial index filtering is mandatory:
```sql
WHERE ST_DWithin(
    store.location,
    ST_SetSRID(ST_MakePoint(:user_lng, :user_lat), 4326)::geography,
    :radius_meters
)
```

### 3.3 Scoring Formulation
For store $s_i$ and listing $i$:
$$S(u, s_i) = w_1 \cdot \left(1 - \frac{d(u, s_i)}{R}\right) + w_2 \cdot D_i + w_3 \cdot \text{Rel}(s_i)$$

Where:
* $d(u, s_i)$: Spherical distance in meters between user $u$ and store $s_i$ (`ST_DistanceSphere` or geography distance).
* $R$: Customer-selected search radius in meters ($1,000\text{m} \le R \le 25,000\text{m}$).
* $D_i$: Normalized discount rate calculated by Model 1 ($D_i \in [0.20, 0.75]$).
* $\text{Rel}(s_i)$: Store fulfillment reliability ratio ($\text{Rel} \in [0.0, 1.0]$):
  $$\text{Rel}(s_i) = \frac{\text{Successful In-Store Redemptions}}{\text{Total Reservations Accepted}}$$
  *(Default for new verified stores with $< 5$ orders: $0.80$ baseline).*
* Weights:
  * $w_1 = 0.45$ (Proximity)
  * $w_2 = 0.35$ (Economic discount depth)
  * $w_3 = 0.20$ (Store service reliability)
  * $\sum w_k = 1.00$

### 3.4 Invariants & Guards
1. **Distance Clamp:** If $d(u, s_i) > R$, factor $(1 - d/R)$ clamped to $0.0$.
2. **Reliability Normalization:** $\text{Rel}(s_i)$ strictly bounded in range $[0.0, 1.0]$ (never integer $0–100$).
3. **Score Range:** Total score $S(u, s_i) \in [0.0, 1.0]$.
