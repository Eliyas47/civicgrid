# CivicGrid — Municipal Services & Permit Management System

Production-grade RESTful API for managing the full lifecycle of municipal permit applications, inspections, violations, fines, and appeals.

**Stack:** Node.js 20 · Express 4 · PostgreSQL 15 · Sequelize 6 · Jest 29 · Docker

---

## Quick Start

```bash
# Clone and install
npm install

# Start with Docker Compose (API + PostgreSQL)
docker compose up --build

# Run migrations and seed data
npm run migrate
npm run seed

# Run tests
npm test
npm run test:unit
npm run test:integration
```

## Environment Variables

Copy `.env.example` to `.env` and set:

| Variable | Description | Default |
|---|---|---|
| `DB_NAME` | PostgreSQL database name | `civicgrid_db` |
| `DB_USER` | Database user | `civicgrid` |
| `DB_PASSWORD` | Database password | — |
| `JWT_SECRET` | JWT signing secret (min 32 chars) | — |
| `JWT_EXPIRES_IN` | Token lifetime | `8h` |
| `DAILY_INTEREST_RATE_DEFAULT` | Fine accrual daily rate | `0.001` |

## API Reference

All endpoints are prefixed with `/api/v1`. Authentication via `Bearer <JWT>`.

### Auth
- `POST /auth/register` — Register new user
- `POST /auth/login` — Authenticate and receive JWT
- `GET /auth/me` — Current user profile

### Permits
- `POST /permits` — Submit permit application
- `GET /permits` — List permits (officer/supervisor/admin)
- `GET /permits/my` — Own applications
- `GET /permits/:id` — Full permit detail
- `POST /permits/:id/advance` — Advance to next stage
- `POST /permits/:id/reject` — Reject and return to DOCUMENT_REVIEW
- `POST /permits/:id/issue` — Issue an APPROVED permit
- `POST /permits/:id/suspend` — Suspend an ACTIVE permit
- `POST /permits/:id/revoke` — Revoke a permit

### Fees
- `GET /permits/:id/fee` — Fee record with payment status
- `POST /permits/:id/fee/pay` — Record fee payment
- `POST /permits/:id/fee/exemption` — File exemption claim
- `POST /permits/:id/fee/exemption/approve` — Approve/reject exemption

### Inspections
- `GET /permits/:id/inspections` — List inspection chain
- `POST /permits/:id/inspections/:seq/schedule` — Request scheduling
- `POST /permits/:id/inspections/:seq/outcome` — Record outcome (PASSED/FAILED/DEFERRED)
- `POST /permits/:id/inspections/:seq/skip` — Skip phase (supervisor only)

### Violations & Fines
- `POST /violations` — Raise violation
- `POST /violations/:id/resolve` — Mark resolved
- `POST /violations/:id/dismiss` — Dismiss with justification
- `GET /fines/:id` — Fine detail
- `POST /fines/:id/pay` — Record fine payment
- `GET /fines/reconciliation` — Revenue reconciliation report

### Appeals
- `POST /appeals` — File appeal (FINE or PERMIT_DECISION)
- `POST /appeals/:id/decide` — Adjudicate (UPHELD/REDUCED/DISMISSED)
- `POST /appeals/:id/withdraw` — Withdraw appeal

### Analytics
- `GET /analytics/permits` — Throughput report
- `GET /analytics/stages` — Stage bottleneck report
- `GET /analytics/violations` — Violation frequency report
- `GET /analytics/fines` — Fine revenue report
- `GET /analytics/inspections` — Inspection pass rate
- `GET /analytics/officers` — Officer workload

## Architecture

```
src/
├── app.js            Express factory
├── server.js         Entry point
├── config/           DB + env config
├── models/           14 Sequelize models
├── routes/           10 route files
├── controllers/      Request/response layer
├── services/         Business logic (injectable)
├── jobs/             Nightly cron job
├── middleware/       Auth, RBAC, validation, errors
└── utils/            Working days, permit number, logger
```

## User Roles

| Role | Description |
|---|---|
| `applicant` | Submits permits, pays fees, files appeals |
| `contractor` | Same as applicant; tracked in contractor registry |
| `inspector` | Records inspection outcomes, raises violations |
| `permit_officer` | Advances/rejects permit stages |
| `supervisor` | All officer actions + suspension, revocation, escalations |
| `adjudicator` | Rules on appeals |
| `admin` | Full system access |

## Fee Calculation

Fees use bracket-based calculation:
```
fee = base_amount + (valuation - lower_bound) * rate_per_unit
```
Additive surcharges applied first, then multiplicative. Exemptions reduce final amount.

## Fine Accrual

Simple interest (not compound), running nightly:
```
interest_increment = issued_amount * daily_interest_rate
```
Fines under appeal are excluded. Idempotent — re-running on same date is safe.

---

*Author: Eliyas Siyum — June 2026*

// @staged 2026-05-04
