# Role & Objective
You are a Principal Software Architect and Lead Engineering Reviewer. Your task is to conduct a thorough technical audit and architectural review of my final year capstone project proposal: "MedRescue: An Algorithmic Multi-Store Marketplace and Inventory Optimization Platform for Pharmaceutical Waste Mitigation."

DO NOT WRITE ANY PRODUCTION OR BOILERPLATE CODE YET. Your focus is strictly on architectural validation, gap identification, risk mitigation, and execution strategy.

---

## Review Instructions & Context
1. Ingest and review the attached proposal documents (`MedRescue-Project-Proposal.md` and `.pdf`).
2. Internalize the core domain: near-expiry OTC liquidation via BOPIS (Buy Online, Pick Up In Store), strict regulatory expiry thresholds (TSSG), atomic distributed reservations, and PostGIS hyper-local discovery.
3. Validate against the project constraints: solo developer execution, a 16-week timeline (September 2026 to December 2026), a 6-sprint Agile Scrum lifecycle with Test-Driven Development (TDD), and zero-to-low budget free-tier cloud infrastructure.

---

## Output Deliverables

Please structure your review using the following sections:

### 1. Architectural & Domain Synthesis
- Provide a concise technical summary of the core system architecture (Client Tier, API Gateway, Redis/BullMQ Queue Tier, PostgreSQL/PostGIS Persistence Tier).
- Verify the mathematical formulations:
  - Dynamic Markdown & Expiry Decay Function ($D(\Delta t)$)
  - Therapeutic Safety Shelf-Life Gatekeeper (TSSG: Course Duration + Safety Buffer)
  - Multi-Objective Geospatial Proximity Scoring Model

### 2. Critical Edge Cases & Architectural Critique
Analyze the proposal for hidden technical traps, bottlenecks, or contradictions. Specifically assess:
- **Concurrency & Race Conditions:** The proposal references both Optimistic Concurrency Control (OCC) and PostgreSQL `SELECT ... FOR UPDATE` (Pessimistic Locking) combined with Redis distributed locks. Identify any redundancy, deadlock potential, or lock lease edge cases.
- **Infrastructure Limits:** The proposal plans to use Upstash Serverless Redis (10,000 commands/day free tier) with BullMQ workers and polling. Evaluate whether BullMQ polling frequencies will exhaust this command quota within hours and suggest practical mitigations.
- **Prisma + PostGIS Compatibility:** Prisma ORM has known limitations with native PostGIS spatial queries (such as `ST_DWithin` and GiST index management). Evaluate the planned hybrid approach (Prisma + Raw SQL) and flag potential migration pitfalls.
- **Offline/Counter Friction:** Evaluate the PWA camera scanner, HMAC-SHA256 dynamic token validation, and what occurs during intermittent network dropouts at the physical pharmacy desk.

### 3. Engineering Clarifications & Alternative Implementations
Ask targeted questions where information is ambiguous, and propose better, lighter, or more resilient architectural patterns where applicable (e.g., simplifying the distributed lock stack without sacrificing atomicity).

### 4. Sprint Lifecycle & Milestone Alignment
Review the 16-week, 5-phase timeline and the 6-sprint iterative lifecycle. Map out the critical path for a solo engineer:
- Highlight potential scheduling risks (e.g., balancing Next.js 15, PWA scanner, and k6 benchmark testing within 16 weeks).
- Define TDD boundaries: which modules strictly require unit/integration tests before UI development begins.

### 5. Recommended Tooling: MCP Servers, IDE Plugins & Agent Skills
Provide a curated list of tools specifically tailored to this project stack (Next.js 15, Node.js/Express, PostgreSQL 16 + PostGIS, Redis 7, BullMQ, Docker):
- **Model Context Protocol (MCP) Servers:** Recommend MCP servers that will give you (the AI agent) direct, controlled access to databases, documentation, and local environments (e.g., Postgres/PostGIS MCP, GitHub MCP, Puppeteer/Playwright MCP for testing).
- **IDE Plugins / Extensions:** Best-in-class developer extensions (VS Code / Cursor) for spatial databases, Docker orchestration, and API testing.
- **Agent Workflows & Skills:** Recommended prompting workflows or sub-agent roles (e.g., TDD Test-Generator, OpenAPI Contract Validator, Database Migration Reviewer) to streamline solo delivery.