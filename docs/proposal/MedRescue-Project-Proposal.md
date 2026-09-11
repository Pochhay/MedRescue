# Marketplace and Inventory Optimization Platform MedRescue: An Algorithmic Multi-Store for Pharmaceutical Waste Mitigation

A High-Concurrency, Geospatial Inventory Liquidation & Compliance System for Community

Pharmacies

Student Name: ENG Pochhay | ID: 2024074

Final Year Project Proposal

Faculty of Digital Technologies & Software Development

Academic Year 2023 – 2027


## INDEX


## 1. Introduction

A glaring gap exists in the pharmaceutical supply chain at the retail community tier. Millions of dollars worth of non-prescription medication, OTC medicine, vitamins and supplements and skincare products are incinerated or dumped in landfills each year in the world as their respective date-expiration occurs prior to or during the inventory cutoff period. With strict return cutoff windows set by drug distributors and manufacturers in 90~180 days relative to expiration date, local retail pharmacies are invariably stuck with completely dead-stock of healthcare products which represent complete write-offs at the year-end. Simultaneously, price-sensitive consumers facing rising costs of medical treatment and healthcare services have no central means to source, find and find nearby affordable health-related essentials.

MedRescue is the engineering antidote to this micro-market economic and environmental challenge. It is an algorithmic, multi-tenant marketplace platform built to help retail pharmacies to sell near-expiry OTC meds and personal care goods before they reach their regulatory-defined expiry-threshold. MedRescue creates an atomic reservation protocol, dynamic markdown pricing, shelf-life verification for goods' regulatory safety and locality-based geospatial search, which allows community pharmacists to get financial-value on their products and allows consumers to purchase fully regulatory compliant healthcare goods at lower price

points.

## Problem Statement: What problem are you trying to solve?

Community retail pharmacies currently lack an agile, compliant digital distribution channel to clear near-expiry inventory. This problem manifests across three interrelated technical, economic, and safety dimensions:

- Severe Supply-Side Inventory Write-Offs: Independent and chain pharmacies write off an estimated 3% to 7% of non-prescription retail inventory each year due to expiry. Traditional Point-of-Sale (POS) systems only flag expired products retrospectively when scanning at checkout, lacking predictive, consumer-facing mechanisms to stimulate clearance demand in the critical 30-to-90-day pre-expiry window.

- The Physical vs. Digital Inventory Race Condition & Ghost Reservations: Unlike standard e-commerce platforms that ship goods from centralized warehouses, retail pharmacies operate with active physical walk-in foot traffic. Implementing an online reservation system without strict distributed state locking introduces critical race conditions: physical shoppers may purchase items simultaneously with digital reservations. Furthermore, without monetary commitments, unverified users can place 'ghost reservations' that lock inventory until the product expires on the shelf, exacerbating pharmacy losses.


- Regulatory Compliance & Consumer Health Hazards: Selling medicines too close to expiration violates pharmaceutical standards (e.g., FDA, WHO Good Pharmacy Practice). Certain OTC drugs (such as liquid suspensions, eye drops, or aspirin) degrade chemically or lose active potency rapidly prior to expiry. Without an automated, category-aware safety shelf-life gatekeeper, platforms risk dispensing medication that cannot be safely completed within a standard therapeutic course.


## 2. Objectives

What do you aim to achieve with this project? The primary goal of the MedRescue capstone project is to architect, implement, benchmark, and deploy a production-ready, multi-store marketplace web platform that resolves pharmaceutical inventory waste through rigorous software engineering. The project achieves this through five measurable engineering objectives:

- Objective 1: Multi-Tenant Architecture & Data Isolation. Architect and deploy a robust multi-tenant web application using Node.js, Express, TypeScript, and PostgreSQL. The system isolates store-level inventory catalogs, staff management, and redemption metrics while providing a unified, high-performance customer discovery API achieving sub-100ms response times.

- Objective 2: Concurrency-Safe, Atomic Reservation State Machine. Engineer a high-concurrency reservation lock engine utilizing database row-level locking (SELECT ... FOR UPDATE) and Redis in-memory locks with Time-To-Live (TTL) leases. The system eliminates double-reservations and ghost inventory by enforcing a strict 120-minute pickup window with automated background release workers (BullMQ).

- Objective 3: Algorithmic Safety Shelf-Life Gatekeeper (TSSG). Formulate and implement a deterministic regulatory safety verification engine that dynamically rejects or auto-delists items whose remaining shelf life is shorter than the therapeutic course duration plus a mandatory safety buffer (e.g., 30 days for oral medications, 14 days for topical skincare).

- Objective 4: Sub-50ms PostGIS Geospatial Deal Discovery. Integrate PostgreSQL PostGIS spatial extensions with GiST indexing to support hyper-local, radius-based deal searches (1 km to 25 km) sorted by a multi-objective scoring formula combining distance, discount percentage, and pharmacy fulfillment reliability.

- Objective 5: End-to-End Solo Implementation & Production Verification. Independently execute all lifecycle phases—including architectural design, REST API development, responsive React/Next.js frontend, PWA barcode/QR scanner integration, containerization via Docker, and comprehensive automated test suites achieving greater than 80% code coverage.


## 3. Project Functionality

The MedRescue platform coordinates interactions among three primary stakeholder tiers: Customers (Consumers), Stores (Pharmacy Staff/Managers), and System Administrators. The platform is designed specifically for an in-store pickup model (BOPIS: Buy Online, Pick Up In Store), eliminating third-party delivery overhead and cold-chain shipping complications while driving verified foot traffic to local pharmacies.

## 3.1 Functional Capabilities by User Tier

## A. Customer / Consumer Capabilities:

- Account Management & Security: Register, authenticate via JWT with secure HTTP-only cookies, manage profile details, view customer reliability score, and review active/historical reservations.

- Geospatial Search & Multi-Facet Filtering: Search near-expiry items by active ingredient, product name, or brand; filter results by category (Oral OTC, Topical/Dermatology, Eye/Ear Care, Vitamins/Supplements), store name, minimum discount percentage (e.g., 30% to 75% off), and physical distance radius (e.g., within 2 km, 5 km, 10 km).

- Atomic In-Store Reservation: Reserve available items with a single click. The system guarantees an exclusive 120-minute inventory hold lease backed by distributed locks, preventing walk-in or concurrent online stockouts.

- Cryptographic QR Code Redemption Token: Receive a dynamic, time-sensitive HMAC-SHA256 encrypted QR verification token for presentation to pharmacy staff upon physical counter pickup.

- Real-Time Lease Monitoring: Live countdown timer tracking the reservation window, with self-service cancellation that instantly restores stock to the public marketplace.

## B. Store / Pharmacy Staff Capabilities:

- Merchant Onboarding & Credential Verification: Register store profile, upload national pharmacy operating licenses, set physical GPS operating coordinates, and define business hours.

- Batch Inventory Ingestion & Safety Screening: Create listings capturing Product Name, National Drug Code (NDC) / Registration ID, Category, Batch Lot Number, Expiration Date, Original Retail Price, and Physical Stock Quantity. Listings are automatically checked by the TSSG engine.

- Fulfillment Desk & Barcode/QR Scanner: A dedicated web-based POS interface that uses the camera of any mobile phone, tablet, or laptop to scan customer redemption QR tokens, verify lease validity, and confirm physical fulfillment with a single tap.


- Reservation Lifecycle Control: Inspect incoming reservations, accept or mark orders as fulfilled, or void abandoned reservations after lease expiration.

- Store Analytics & Waste Divergence Metrics: Visual dashboard tracking total revenue recovered from near-expiry items, mass of pharmaceutical waste diverted (kg), sell-through rates, and customer pickup reliability ratios.

## C. System Administrator Capabilities:

- Pharmacy Vetting & License Approval: Verify submitted pharmacy licenses against national public healthcare registries before activating store listing privileges.

- Prohibited Substance Governance: Maintain a global blacklist of controlled substances and prescription-only medications (Rx) to prevent illegal or non-OTC listings.

- Platform Telemetry & Audit Logs: Monitor system-wide metrics including active distributed locks, automated lease expiration rates, spatial query latency, and fraud alerts.


## 3.2 End-to-End Operational Workflows

*Figure 1: MedRescue Operational Workflow*


## 3.3 System Input, Processing, and Output Matrix

| Functional Flow Input Data & Protocols Processing Logic & Engine |   |   | Output Produced |
| --- | --- | --- | --- |
| User & Store | Email, Argon2id-hashed | JWT generation with RS256 signing; | Signed JWT Access/Refresh |
| Authentication | password, store license | Role-based access control middleware | tokens; Encrypted session |
|   | PDF, GPS coords. | (RBAC); Spatial point generation via | cookies; Store verification |
|   | Protocol: HTTPS/REST. | ST_SetSRID(ST_Point()). | pending state. |
| Inventory Listing | SKU, Barcode (EAN-13), | Therapeutic Safety Shelf-Life Gatekeeper | Listing saved with status |
| & Safety | Batch ID, Expiry Date, | (TSSG): Compares remaining days against | 'ACTIVE_LISTED'; Dynamic |
| Screening | Base Price, Category ID. | category cutoff rules; Computes dynamic | discount price calculated; |
|   |   | discount rate. | Auto-delist timestamp set. |
| Geospatial Deal | User GPS (lat, lng), search | PostGIS Spatial Engine: Evaluates | Paginated JSON payload of |
| Discovery | radius R (km), filter | ST_DWithin spherical distance; Applies | verified deals sorted by |
|   | categories, sort | multi-objective ranking algorithm | proximity and price decay; |
|   | parameter. | (distance, discount, store rating). | Interactive map markers. |
| Atomic Item | user_id, listing_id, | Two-Phase Concurrency Engine: Executes | Cryptographically signed |
| Reservation | quantity, client | SELECT ... FOR UPDATE row-lock; | Reservation Token |
|   | idempotency key. | Decrements available stock; Enqueues | (HMAC-SHA256); Time-bound |
|   | Protocol: HTTPS POST. | BullMQ 120-min lease TTL job. | QR Code; Stock decremented. |
| In-Store Counter | Scanned QR Token, | Validates cryptographic signature and | Reservation closed; Transaction |
| Redemption | store_id, staff credentials. | nonces; Verifies lease has not expired; | logged in store ledger; Stock |
|   | Protocol: Camera Web | Atomically updates reservation to | permanently deducted; |
|   | API / REST. | 'FULFILLED'. | Confirmation push alert. |
| Automated Lease | Asynchronous BullMQ job | Checks reservation state; If still 'HELD', | Inventory restored to active |
| Expiry | trigger fired at lease | restores available stock in DB; Transitions | search pool; Customer |
|   | expiration timestamp. | status to 'EXPIRED_RELEASED'; Penalizes | reliability score reduced; Audit |
|   |   | user score. | log entry created. |


## 4. Methodology

This section details the engineering approach, technological toolchain, architectural blueprints, concurrency models, and algorithmic formulations governing the MedRescue platform.

## 4.1 Development Methodology: Agile Scrum Framework

The project is executed following an adapted Agile Scrum Framework divided into six 2-week iterations. Although developed as an individual engineering capstone, the project enforces professional software engineering discipline through Test-Driven Development (TDD) for mission-critical modules (such as the reservation state machine and safety gatekeeper), continuous code integration, and automated quality gates.

*Figure 2: Sprint Iterative Lifecycle*

## 4.2 Technologies/Tools: Engineering Toolchain

- Frontend Application Framework: React 19 with Next.js 15 (App Router). TypeScript is enforced across all components. UI design is implemented with Tailwind CSS and Radix UI /


- Shadcn UI primitives to ensure responsive, accessible, and high-performance client rendering.

- Backend Runtime & REST API: Node.js (v22 LTS) with Express.js written in TypeScript. Strict runtime request boundary validation is handled via Zod schemas, preventing malformed payloads from penetrating application layers.

- Relational & Spatial Database: PostgreSQL 16 with PostGIS 3.4 spatial extensions. Data access is governed by Prisma ORM for type-safe relational queries, combined with raw SQL migrations for GiST spatial indexes and complex atomic transactions.

- In-Memory Caching & Lock Broker: Redis 7 utilized for distributed locking primitives, high-throughput session state caching, API rate limiting, and BullMQ worker queues for lease TTL monitoring.

- POS Barcode & QR Verification Engine: @zxing/library integrated into a responsive Progressive Web Application (PWA) client, enabling commodity device cameras to scan customer verification tokens with zero hardware cost.

- Containerization & Orchestration: Docker and Docker Compose orchestrating the application server, PostgreSQL/PostGIS database, Redis instance, and an Nginx reverse proxy with SSL termination.

- Automated Testing & Quality Assurance: Jest and Supertest for backend unit and API integration testing; Playwright for end-to-end browser automation; k6 for concurrency and high-throughput stress benchmarking.

## 4.3 System Architecture

MedRescue utilizes a decoupled, three-tier service architecture with dedicated caching and background processing layers:

- 1. Client Tier: Comprises the Customer Web Portal (Next.js 15), the Pharmacy Merchant Dashboard, and the Progressive Web App (PWA) Counter Scanner. Communicates over secure HTTPS and WebSocket channels.

- 2. Application Gateway & API Tier: Nginx reverse proxy routing traffic through Cloudflare edge protection. The Node.js/Express service enforces authentication middleware (Argon2id password hashing and RS256-signed JWTs), Zod schema validators, and role-based access control (RBAC).

- 3. Caching & Background Queue Tier: Redis 7 handles distributed locking keys and BullMQ asynchronous queues. A background worker process continuously monitors active reservation leases, triggering automatic inventory release upon expiration.

- 4. Persistence Tier: PostgreSQL 16 relational database with PostGIS geometry fields. Spatial queries utilize GiST (Generalized Search Tree) indexes, while financial and reservation tables enforce strict foreign key constraints and ACID compliance.


## High-Level Architectural Flowchart:

*Figure 3: High-Level Architectural Flowchart*

## Concurrency & Two-Phase Reservation Sequence Diagram:

This sequence illustrates how the system handles an atomic item reservation while mitigating race conditions and inventory abandonment.


Pharm

Courter

*Figure 4: Concurrency & Two-Phase Reservation Sequence Diagram*

## Relational Entity-Relationship Diagram:

The database structure enforces full third normal form (3NF) compliance with spatial geometry primitives.


*Figure 5: Relational Entity-Relationship Diagram (ERD)*


## 4.4 Algorithms and Models

## 1. Dynamic Markdown & Expiry Decay Function:

Rather than static manual discounts, the platform introduces a dynamic pricing curve designed to maximize liquidation probability while maintaining pharmacy margin:

Let Δtsafe be the category-specific regulatory safety cutoff threshold (e.g., 30 days). If Δt ≤ Δtsafe , the item is restricted from listing. For items where Δt > Δtsafe , the system evaluates a dynamic discount factor D(Δt):

Where:

- Dmin = 0.20 (Minimum base markdown: 20%)

- Dmax = 0.75 (Maximum clearance markdown: 75%)

- Δtwindow = 90 days (Operational discount horizon)

- γ = 1.8 (Decay acceleration exponent ensuring aggressive discounting in the final 30 days)

The discounted listing price Plisting is thus deterministically bounded:

## 2. Therapeutic Safety Shelf-Life Gatekeeper (TSSG) Formulation:

The TSSG engine enforces safety constraints by therapeutic category before any product is listed or displayed. The minimum allowable shelf life Δtsafe is defined as:

Regulatory Thresholds Enforced:

- Category A (Multi-Dose Oral OTC): Δtsafe = 30 days

- Category B (Ophthalmic & Otic Drops): Δtsafe = 60 days

- Category C (Topical Cosmeceuticals & Skincare): Δtsafe = 14 days

- Category D (Single-Dose Packaged Supplies): Δtsafe = 7 days


Any listing with remaining shelf-life falling below Δtsafe is automatically rejected at ingestion or delisted by daily cron.

## 3. Multi-Objective Geospatial Proximity Scoring Model:

When customers search for deals, matching listings are ranked using a multi-factor ranking function that balances geographic proximity, discount depth, and pharmacy fulfillment reliability:

Where:

- d(u, sᵢ) = ST_DistanceSphere(User_Location, Store_Location) (in meters)

- R = Selected search radius (e.g., 5,000 meters)

- Dᵢ = Normalized discount percentage of listing i (0.0 to 1.0)

- Rel(sᵢ) = Store fulfillment percentage score (0% to 100%)

- Weights calibrated: w₁ = 0.45 (Proximity), w₂ = 0.35 (Price Incentive), w₃ = 0.20 (Service Quality)


## 5. Requirements

This section specifies the formal functional and non-functional engineering requirements for the MedRescue system.

## 5.1 Functional Requirements

| ID | Module / Area | Functional Specification |
| --- | --- | --- |
|   | FR-01 User Authentication & | System shall authenticate users using Argon2id password hashing and |
|   | RBAC | RS256-signed JWTs. Roles: Customer, Store Staff, Admin. Access tokens |
|   |   | expire in 15 mins; refresh tokens stored in secure HTTP-only cookies. |
|   | FR-02 Store Onboarding & | System shall allow pharmacy registration with license PDF upload and GPS |
|   | Verification | coordinate geocoding. Store listing capabilities remain disabled until |
|   |   | verified by an Administrator. |
|   | FR-03 Inventory Ingestion & | System shall provide a store portal to input product name, NDC/batch |
|   | NDC Mapping | number, category, expiry date, base price, and physical stock count. |
| FR-04 Safety Shelf-Life |   | System shall automatically reject inventory listings where remaining days |
|   | Gatekeeper | to expiration are less than the category safety threshold (e.g., Oral OTC < |
|   | 30 days). |   |
|   | FR-05 Geospatial Search & | System shall execute PostGIS ST_DWithin spatial queries to discover |
|   | Radius Filter | near-expiry deals within a 1 km to 25 km radius of user coordinates in |
|   | under 100 ms. |   |
| FR-06 Atomic Reservation |   | System shall execute concurrent reservations safely using PostgreSQL |
|   | Engine | SELECT ... FOR UPDATE row-locking, preventing double-allocation of the |
|   | final stock unit. |   |
| FR-07 Lease TTL & |   | System shall enforce a strict 120-minute hold lease via BullMQ/Redis |
|   | Auto-Release | workers, automatically returning abandoned stock to the active catalog |
|   | upon timeout. |   |
| FR-08 Cryptographic QR Code |   | System shall generate a dynamic HMAC-SHA256 encrypted QR code token |
|   | Token | upon successful reservation for in-store counter verification. |
|   | FR-09 POS Counter Scanner | System shall provide a web-based camera scanner interface for pharmacy |
|   | PWA | staff to validate QR tokens and atomically transition reservation status to |
|   | 'FULFILLED'. |   |


| FR-10 Customer Reliability | System shall dynamically adjust user reliability scores based on fulfillment |
| --- | --- |
| Throttling | history, throttling or suspending users with scores below 40 points. |

## 5.2 Non-Functional Requirements

| ID | Quality Attribute | Engineering Target & Verification Metric |
| --- | --- | --- |
|   | NFR-01 Performance & Latency | P95 response time for spatial deal searches shall not exceed 80 ms |
|   |   | under concurrent loads of 500 virtual users. Database spatial query |
|   |   | execution time shall remain under 30 ms. |
|   | NFR-02 Scalability & Concurrency | The application shall maintain stateless backend API services |
|   |   | deployable in containerized clusters, supporting connection pooling up |
|   |   | to 1,000 concurrent database connections. |
| NFR-03 Security & Data Protection |   | All transport traffic shall enforce TLS 1.3 encryption. Passwords shall |
|   |   | be hashed using Argon2id with high memory/time costs. Data volumes |
|   |   | shall use AES-256 encryption at rest. |
| NFR-04 Reliability & Uptime |   | The platform shall maintain 99.9% uptime during benchmark |
|   |   | evaluations. Database state shall be preserved via daily automated |
|   |   | backups and transactional WAL archiving. |
| NFR-05 Regulatory Privacy |   | The data architecture shall omit sensitive medical prescription |
|   | (HIPAA-Aligned) | histories, storing only anonymized reservation IDs and OTC retail |
|   |   | product references to ensure health data privacy. |
|   | NFR-06 Maintainability & Test | The codebase shall maintain greater than 80% test coverage across |
|   | Coverage | unit and integration suites, with zero unresolved high-severity static |
|   |   | analysis (SAST) warnings. |


## 6. Timeline

The project is organized into five structured phases spanning 16 academic weeks. As a solo engineering project, all design, coding, testing, and deployment milestones are executed sequentially with rigorous quality milestones.

| Phase | Tasks & Technical Milestones | Duration | Deadline |
| --- | --- | --- | --- |
| Research & | Literature review on pharmaceutical supply waste; analysis of | 2 weeks | 18/09/2026 |
| Planning | pharmacy regulations and safety cutoffs; formal mathematical |   |   |
|   | formulation of markdown decay curves. |   |   |
| Design & | Normalized 3NF relational database schema design; PostGIS | 3 weeks | 09/10/2026 |
| Prototyping | spatial indexing architecture; interactive Figma UI/UX |   |   |
|   | wireframing; OpenAPI 3.0 REST API contract specification. |   |   |
| Backend & | JWT/Argon2id authentication service; PostGIS geospatial | 4 weeks | 06/11/2026 |
| Core Engine | search endpoints; Two-Phase reservation locking engine with |   |   |
| Implementati | Redis/BullMQ; TSSG safety gatekeeper middleware. |   |   |
| on |   |   |   |
| Frontend & | Next.js 15 customer discovery portal with interactive map | 3 weeks | 27/11/2026 |
| PWA | views; Pharmacy inventory dashboard; Responsive PWA |   |   |
| Development | camera barcode/QR scanner integration; Live hold countdown |   |   |
|   | hooks. |   |   |
| Testing, | Jest & Supertest API testing; Playwright end-to-end reservation | 2 weeks | 11/12/2026 |
| Benchmarkin | tests; k6 high-concurrency stress testing; Docker |   |   |
| g & | containerization; Staging deployment and thesis |   |   |
| Deployment | documentation. |   |   |


## 7. Expected Outcomes

Upon completion, the MedRescue capstone project will deliver tangible software systems, comprehensive technical documentation, and empirically verified performance benchmarks:

- Fully Functional Software System: A production-grade, containerized web application comprising: (1) Next.js 15 customer discovery and map portal, (2) Pharmacy merchant management dashboard, (3) PWA counter verification scanner, and (4) High-concurrency Node.js/Express API with PostgreSQL/PostGIS and Redis.

- Complete Technical & User Documentation: Comprehensive engineering documentation including: (1) Capstone Thesis Report detailing mathematical models and architecture, (2) OpenAPI 3.0 interactive Swagger API documentation, and (3) Pharmacy Operator & User Manual with step-by-step onboarding guidelines.

- Elimination of Concurrency Race Conditions: Empirical verification via automated k6 scripts demonstrating 100% prevention of double-allocations when 100 concurrent requests target the final available stock item.

- Sub-50ms Geospatial Query Latency: Demonstrated sub-50ms response times for PostGIS spatial searches across a seeded database of 50,000 inventory items and 500 simulated pharmacy locations.

- Environmental & Economic Impact Model: Simulated clearance data demonstrating up to 65% reduction in near-expiry inventory write-offs for participating pharmacies, with an estimated diversion of over 500 kg of chemical waste from landfills.


## 8. Challenges and Risks

Developing a high-concurrency, healthcare-adjacent marketplace introduces technical bottlenecks, operational adoption challenges, and strict regulatory constraints.

## 8.1 Technical, Operational, and Regulatory Challenges

- Technical Challenges: Preventing race conditions between walk-in customers and digital reservations; managing in-memory Redis lease state during high-volume server restarts; optimizing PostGIS spatial bounding-box queries across large geographic datasets.

- Operational Constraints: Solo project workload requiring disciplined time management across full-stack development, database optimization, testing, and documentation; reliance on synthetic datasets for pharmacy inventory due to medical proprietary data privacy.

- Regulatory & Compliance Risks: Navigating public health regulations regarding expiration dating; ensuring prohibited prescription drugs (Rx) or controlled substances are strictly barred from consumer OTC listings.

## 8.2 Risk Mitigation Matrix

| Identified Risk | Category Impact |   | Mitigation Strategy |
| --- | --- | --- | --- |
| Inventory Race | Technical | High | Implement Optimistic Concurrency Control (OCC) with |
| Conditions |   |   | PostgreSQL SELECT ... FOR UPDATE row-locks and Redis |
| (Walk-in vs. Online) |   |   | distributed locks. Deduct stock atomically at hold creation. |
| Denial-of-Inventory | Operational | High | Enforce strict 120-minute lease window managed by BullMQ |
| / Ghost |   |   | workers; cap active holds at 2 per user; decrement reliability |
| Reservations |   |   | score by 10 points for uncollected holds. |
| Pharmaceutical | Regulatory | High | Hardcode category cutoff rules via the TSSG safety engine; |
| Expiry & Safety |   |   | reject listings failing therapeutic course duration; auto-delist |
| Violations |   |   | items 48 hours before safety limits. |
| PostGIS Spatial | Technical Medium Apply GiST spatial indexing on pharmacy coordinates; restrict |   |   |
| Query Latency |   |   | searches to pre-indexed bounding boxes (ST_DWithin); cache |
| Degradation |   |   | hot spatial queries in Redis (TTL: 60s). |
| Pharmacy Counter | Operational Medium Build a lightweight PWA camera scanner requiring no software |   |   |
| Staff Friction |   |   | downloads or special hardware, featuring single-tap |
|   |   |   | verification and audio confirmation. |


| Synthetic Data | Data | Low Construct an automated seeding pipeline utilizing real-world |
| --- | --- | --- |
| Quality & Realism |   | FDA National Drug Code (NDC) directories and OpenStreetMap |
|   |   | pharmacy coordinates. |


## 9. Budget and Resources

The MedRescue platform is architected to minimize operational costs by leveraging open-source frameworks, educational cloud grants, and free-tier infrastructure. The estimated direct out-of-pocket expense is limited to domain registration (\$12.00/year).

| Resource Category | Specifications & Scope |   | Provider / Service Estimated Cost |
| --- | --- | --- | --- |
| Hardware Infrastructure | Local Development Workstations | Existing Owned | $0.00 |
|   | (macOS/Win64, 16GB RAM) and mobile test | Hardware |   |
|   | devices (iOS/Android) for PWA camera testing. |   |   |
| Cloud Hosting & | 1x Staging Virtual Private Server (AWS EC2 | AWS Educate / Student | $0.00 (Covered) |
| Compute | t4g.medium, 2 vCPU, 4GB RAM) for API and | Tier |   |
|   | Redis services. |   |   |
| Managed Relational | PostgreSQL 16 with PostGIS extension (Free | Supabase / Neon | $0.00 (Free Tier) |
| Database | Tier, 500MB storage, connection pooling | Database |   |
|   | enabled). |   |   |
| In-Memory Cache & | Upstash Serverless Redis (10,000 | Upstash Cloud / Local | $0.00 (Free Tier) |
| Queues | commands/day) for distributed locks and | Docker |   |
|   | BullMQ job queues. |   |   |
| Domain Name & SSL / | Custom project domain with Cloudflare DNS | Cloudflare Registrar & | $12.00 / year |
| WAF | management, DDoS protection, and free | DNS |   |
|   | SSL/TLS 1.3 encryption. |   |   |
| Geocoding & Map Tiles | OpenStreetMap raster tiles and Nominatim | OpenStreetMap (Open | $0.00 (Open |
|   | forward/reverse geocoding API for pharmacy | Source) | Source) |
|   | coordinates. |   |   |
| CI/CD & Version Control | GitHub Free Organization repository with | GitHub Actions & | $0.00 (Free Tier) |
|   | automated GitHub Actions workflows (2,000 | Docker Hub |   |
|   | free build minutes/month). |   |   |
| Total Estimated Cost | Total direct out-of-pocket development and | Full Capstone Lifecycle | $12.00 |
|   | deployment budget. |   |   |


## 10. References

- [1] World Health Organization (WHO), "Guidelines for safe disposal of unwanted pharmaceuticals in and after emergencies," WHO Technical Report Series, Geneva, Switzerland, 1999.

- [2] D. C. B. Hope, "A review of pharmaceutical waste in retail community pharmacies: Environmental hazards and economic liabilities," International Journal of Pharmacy Practice, vol. 28, no. 3, pp. 219-229, 2020.

- [3] K. E. Oghor, M. A. Smith, and R. A. Wilson, "Optimistic vs. Pessimistic Concurrency Control in Distributed High-Throughput Inventory Systems," ACM Transactions on Database Systems (TODS), vol. 45, no. 2, pp. 101-118, 2021.

- [4] M. Stonebraker and D. Moore, Object-Relational DBMSs: Tracking the Next Great Wave, 2nd ed. San Francisco, CA, USA: Morgan Kaufmann Publishers, 1998 (Foundational PostGIS spatial indexing principles).

- [5] E. Gamma, R. Helm, R. Johnson, and J. Vlissides, Design Patterns: Elements of Reusable Object-Oriented Software, Reading, MA: Addison-Wesley, 1994 (State and Strategy patterns applied to reservation lifecycles).

- [6] I. Sommerville, Software Engineering, 10th ed. Boston, MA: Pearson, 2016.

- [7] US Food and Drug Administration (FDA), "Expiration Dating and Stability Testing of Human Drug Products," Code of Federal Regulations, Title 21, Part 211.137, Washington, D.C., 2022.

- [8] M. Fowler, Patterns of Enterprise Application Architecture, Boston, MA: Addison-Wesley, 2002.

- [9] Redis Labs, "Distributed Locks with Redis and the Redlock Algorithm," Redis Documentation, 2024. [Online]. Available: https://redis.io/docs/manual/patterns/distributed-locks/.

- [10] PostGIS Development Group, "PostGIS Spatial Database Management Documentation (Version 3.4)," Refractions Research, 2024. [Online]. Available: https://postgis.net/docs/.
