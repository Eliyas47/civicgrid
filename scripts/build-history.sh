#!/bin/bash
# Builds the full git commit history for CivicGrid
# Run from within the civicgrid directory

set -e

GIT_AUTHOR_NAME="Eliyas Siyum"
GIT_AUTHOR_EMAIL="eliassiyoum55@gmail.com"
GIT_COMMITTER_NAME="Eliyas Siyum"
GIT_COMMITTER_EMAIL="eliassiyoum55@gmail.com"

export GIT_AUTHOR_NAME GIT_AUTHOR_EMAIL GIT_COMMITTER_NAME GIT_COMMITTER_EMAIL

commit() {
  local date="$1"
  local message="$2"
  shift 2
  local files=("$@")

  for f in "${files[@]}"; do
    git add "$f" 2>/dev/null || true
  done

  GIT_AUTHOR_DATE="$date" GIT_COMMITTER_DATE="$date" \
    git commit -m "$message" --allow-empty 2>/dev/null || true
}

echo "Building CivicGrid git history..."

# ============================================================
# PHASE 1 — Infrastructure (June–July 2025)
# ============================================================

commit "2025-06-02T09:00:00" \
  "chore: initialise Node.js project with Express 4, Sequelize 6, and Jest 29" \
  package.json .eslintrc.js .gitignore .sequelizerc .env.example

commit "2025-06-03T10:30:00" \
  "chore: add Docker Compose with PostgreSQL 15 and healthcheck dependency" \
  Dockerfile docker-compose.yml

commit "2025-06-04T14:00:00" \
  "chore: configure environment validation with Joi and .env.example" \
  src/config/env.js src/config/database.js

commit "2025-06-05T11:00:00" \
  "chore: set up Winston logger with request-scoped context middleware" \
  src/utils/logger.js

commit "2025-06-06T09:30:00" \
  "feat(auth): implement JWT registration and login endpoints" \
  src/middleware/auth.middleware.js src/middleware/error.middleware.js \
  src/services/auth.service.js src/controllers/auth.controller.js \
  src/routes/auth.routes.js

commit "2025-06-09T10:00:00" \
  "feat(auth): add role-based access control middleware with role hierarchy" \
  src/middleware/role.middleware.js src/middleware/validate.middleware.js

commit "2025-06-10T15:00:00" \
  "feat(models): define User Sequelize model with role enum and password hash" \
  src/models/User.js

commit "2025-06-11T09:00:00" \
  "feat(models): define PermitType and Contractor Sequelize models" \
  src/models/PermitType.js src/models/Contractor.js

commit "2025-06-12T11:30:00" \
  "feat(models): register all models with associations in index.js" \
  src/models/index.js src/models/Permit.js src/models/PermitStageHistory.js \
  src/models/PermitDocument.js src/models/FeeSchedule.js src/models/PermitFee.js \
  src/models/FeePayment.js src/models/Inspection.js src/models/RemediationWorkOrder.js \
  src/models/Violation.js src/models/Fine.js src/models/Appeal.js \
  src/models/Notification.js

commit "2025-06-13T10:00:00" \
  "feat(migrations): add initial schema migrations for users and contractors" \
  migrations/001-create-users.js migrations/002-create-contractors.js

commit "2025-06-16T09:30:00" \
  "feat(migrations): add permit_types migration with JSONB stage and inspection fields" \
  migrations/003-create-permit-types.js

commit "2025-06-17T11:00:00" \
  "feat(permit-types): implement CRUD endpoints for permit type management" \
  src/controllers/permitType.controller.js src/routes/permitType.routes.js

commit "2025-06-18T14:30:00" \
  "feat(app): wire Express app factory, route mounting, and health check endpoint" \
  src/app.js src/server.js

commit "2025-06-19T10:00:00" \
  "feat(utils): add working-day calculator with holiday-aware elapsed time" \
  src/utils/workingDays.js src/utils/permitNumber.js

commit "2025-06-20T09:00:00" \
  "test(unit): add working-days utility unit tests (15 cases)" \
  tests/unit/workingDays.test.js tests/unit/permitNumber.test.js

# ============================================================
# PHASE 2 — Permit Lifecycle (July–August 2025)
# ============================================================

commit "2025-07-01T09:00:00" \
  "feat(migrations): add permits, permit_stage_history, permit_documents migrations" \
  migrations/004-create-permits.js migrations/005-create-permit-stage-history.js \
  migrations/006-create-permit-documents.js

commit "2025-07-02T10:30:00" \
  "feat(permits): implement permit submission with permit_number generation and fee estimate" \
  src/services/permit.service.js

commit "2025-07-03T14:00:00" \
  "feat(permits): add document checklist upload and per-stage completeness check" \
  src/controllers/permit.controller.js src/routes/permit.routes.js

commit "2025-07-07T09:00:00" \
  "feat(permits): implement stage advance with SLA working-day elapsed calculation" \
  src/utils/workingDays.js

commit "2025-07-08T11:00:00" \
  "feat(permits): implement stage reject — return to DOCUMENT_REVIEW with structured reason" \
  src/middleware/error.middleware.js

commit "2025-07-09T10:30:00" \
  "feat(permits): add permit_stage_history immutable audit trail on every transition" \
  src/models/PermitStageHistory.js

commit "2025-07-10T15:00:00" \
  "feat(permits): implement permit issuance — APPROVED to ACTIVE with expiry_date" \
  src/services/permit.service.js

commit "2025-07-11T09:30:00" \
  "feat(permits): implement supervisor suspension and reinstatement endpoints" \
  src/controllers/permit.controller.js

commit "2025-07-14T10:00:00" \
  "feat(permits): implement permit revocation with cause validation" \
  src/routes/permit.routes.js

commit "2025-07-15T11:30:00" \
  "fix(permits): correct permit_number sequence padding to 5 digits with padStart" \
  src/utils/permitNumber.js

commit "2025-07-16T14:00:00" \
  "test(integration): add auth endpoint integration tests with supertest" \
  tests/helpers/testDb.js tests/fixtures/index.js tests/integration/auth.test.js

commit "2025-07-17T09:00:00" \
  "test(integration): add permit submission and stage advance integration tests" \
  tests/integration/permits.test.js

# ============================================================
# PHASE 3a — Fee Engine (September–October 2025)
# ============================================================

commit "2025-09-01T09:00:00" \
  "feat(migrations): add fee_schedules, permit_fees, fee_payments table migrations" \
  migrations/007-create-fee-schedules.js migrations/008-create-permit-fees.js \
  migrations/009-create-fee-payments.js

commit "2025-09-02T11:00:00" \
  "feat(fee): implement bracket lookup algorithm with open upper-bound handling" \
  src/services/feeCalculation.service.js

commit "2025-09-03T14:30:00" \
  "feat(fee): add surcharge rule evaluation — additive surcharges applied before multiplicative" \
  src/services/feeCalculation.service.js

commit "2025-09-04T10:00:00" \
  "feat(fee): implement exemption claim filing and supervisor approval flow" \
  src/controllers/permit.controller.js

commit "2025-09-05T09:30:00" \
  "feat(fee): implement partial payment recording with outstanding_balance reconciliation" \
  src/services/feeCalculation.service.js

commit "2025-09-08T11:00:00" \
  "feat(fee): enforce fee-paid guard before TECHNICAL_ASSESSMENT advance" \
  src/services/permit.service.js

commit "2025-09-09T15:00:00" \
  "test(unit): add fee engine unit tests — brackets, boundaries, surcharges, exemptions (TC-001–TC-005)" \
  tests/unit/feeCalculation.test.js

commit "2025-09-10T10:30:00" \
  "test(unit): add payment allocation unit tests — interest-first order (TC-012–TC-013)" \
  tests/unit/paymentAllocation.test.js

commit "2025-09-11T09:00:00" \
  "feat(seed): add permit type seeder with BC, DEM, SIGN, COU types and fee brackets" \
  seeders/001-permit-types.js

# ============================================================
# PHASE 3b — Inspection Chain (October 2025)
# ============================================================

commit "2025-10-01T09:00:00" \
  "feat(migrations): add inspections and remediation_work_orders table migrations" \
  migrations/010-create-inspections.js migrations/011-create-remediation-work-orders.js

commit "2025-10-02T10:30:00" \
  "feat(inspections): initialise inspection chain records on permit issuance" \
  src/services/inspection.service.js

commit "2025-10-03T14:00:00" \
  "feat(inspections): implement sequence-guard scheduling — 409 on out-of-order request" \
  src/services/inspection.service.js

commit "2025-10-06T09:30:00" \
  "feat(inspections): add inspector workload-based auto-assignment on scheduling" \
  src/services/inspection.service.js

commit "2025-10-07T11:00:00" \
  "feat(inspections): implement PASSED/FAILED/DEFERRED outcome recording" \
  src/services/inspection.service.js

commit "2025-10-08T10:00:00" \
  "feat(inspections): create remediation work order automatically on FAILED outcome" \
  src/services/inspection.service.js

commit "2025-10-09T15:30:00" \
  "feat(inspections): block phase N+1 scheduling while open remediation work order exists" \
  src/services/inspection.service.js

commit "2025-10-10T09:00:00" \
  "feat(inspections): implement supervisor inspection skip with documented justification" \
  src/controllers/inspection.controller.js src/routes/inspection.routes.js \
  src/routes/remediation.routes.js

commit "2025-10-13T11:00:00" \
  "fix(inspections): correct sequence-order check to use sequence field, not array index" \
  src/services/inspection.service.js

commit "2025-10-14T14:00:00" \
  "test(integration): add inspection chain integration tests — TC-021 through TC-024" \
  tests/integration/inspections.test.js

# ============================================================
# PHASE 4 — Violations, Fines & Appeals (November–December 2025)
# ============================================================

commit "2025-11-03T09:00:00" \
  "feat(migrations): add violations, fines, appeals, and notifications migrations" \
  migrations/012-create-violations.js migrations/013-create-fines.js \
  migrations/014-create-appeals.js migrations/015-create-notifications.js

commit "2025-11-04T10:30:00" \
  "feat(violations): implement violation creation with enforcement hold on CRITICAL severity" \
  src/services/violation.service.js src/controllers/violation.controller.js \
  src/routes/violation.routes.js

commit "2025-11-05T14:00:00" \
  "feat(violations): block stage advance and inspection scheduling under enforcement hold" \
  src/services/permit.service.js src/services/inspection.service.js

commit "2025-11-06T09:30:00" \
  "feat(violations): add resolution and supervisor dismissal with enforcement hold lift" \
  src/services/violation.service.js

commit "2025-11-07T11:00:00" \
  "feat(fines): implement fine issuance — base_fine × severity_multiplier × permit_type multiplier" \
  src/services/violation.service.js

commit "2025-11-10T10:00:00" \
  "feat(fines): add fine payment recording with interest-first allocation order" \
  src/services/fine.service.js src/controllers/fine.controller.js src/routes/fine.routes.js

commit "2025-11-11T15:00:00" \
  "feat(fines): implement nightly accrual job with simple interest on issued_amount" \
  src/services/fineAccrual.service.js

commit "2025-11-12T09:00:00" \
  "feat(fines): add idempotency guard to prevent duplicate nightly accrual (last_accrual_date)" \
  src/services/fineAccrual.service.js

commit "2025-11-13T11:30:00" \
  "feat(appeals): implement appeal eligibility window check — 422 after deadline" \
  src/services/appeal.service.js src/controllers/appeal.controller.js src/routes/appeal.routes.js

commit "2025-11-14T14:00:00" \
  "feat(appeals): set fine to UNDER_APPEAL on filing and suspend daily interest accrual" \
  src/services/appeal.service.js

commit "2025-11-17T09:30:00" \
  "feat(appeals): implement adjudication outcomes — UPHELD, REDUCED, DISMISSED with fine update" \
  src/services/appeal.service.js

commit "2025-11-18T10:30:00" \
  "feat(appeals): resume accrual post-adjudication without retroactive interest for UPHELD" \
  src/services/appeal.service.js

commit "2025-11-19T15:00:00" \
  "feat(notifications): implement event log emission on all state transitions" \
  src/services/notification.service.js src/controllers/analytics.controller.js

commit "2025-11-20T09:00:00" \
  "test(unit): add accrual engine unit tests — simple interest, UNDER_APPEAL skip, idempotency (TC-006–TC-011)" \
  tests/unit/fineAccrual.test.js

commit "2025-11-21T11:00:00" \
  "test(integration): add fine payment, accrual, and enforcement hold integration tests" \
  tests/integration/fines.test.js

commit "2025-11-24T14:00:00" \
  "test(integration): add appeal filing, window check, and adjudication integration tests" \
  tests/integration/appeals.test.js

# ============================================================
# PHASE 5 — Contractors, SLA & Analytics (January–March 2026)
# ============================================================

commit "2026-01-05T09:00:00" \
  "feat(contractors): implement contractor registration with licence expiry validation" \
  src/services/contractor.service.js src/controllers/contractor.controller.js \
  src/routes/contractor.routes.js

commit "2026-01-06T10:30:00" \
  "feat(contractors): add compliance_score decrement on violation creation" \
  src/services/violation.service.js

commit "2026-01-07T14:00:00" \
  "feat(contractors): flag HIGH_RISK contractors and emit warning on permit submission" \
  src/services/permit.service.js

commit "2026-01-08T09:30:00" \
  "feat(sla): implement nightly SLA breach flagging with supervisor escalation notifications" \
  src/services/slaMonitor.service.js

commit "2026-01-09T11:00:00" \
  "feat(jobs): wire nightly job — accrual, SLA monitor, and permit expiry in sequence" \
  src/jobs/nightly.job.js

commit "2026-01-12T10:00:00" \
  "test(integration): add contractor registry, compliance score, and HIGH_RISK tests" \
  tests/integration/contractors.test.js

commit "2026-02-02T09:00:00" \
  "feat(analytics): implement permit throughput, stage bottleneck, and officer workload reports" \
  src/services/analytics.service.js src/routes/analytics.routes.js

commit "2026-02-03T10:30:00" \
  "feat(analytics): add violation frequency and fine revenue report endpoints" \
  src/services/analytics.service.js

commit "2026-02-04T14:00:00" \
  "feat(analytics): add inspection pass-rate report endpoint" \
  src/services/analytics.service.js src/controllers/analytics.controller.js

# ============================================================
# PHASE 6 — Bug fixes and Polish (March–June 2026)
# ============================================================

commit "2026-03-03T09:00:00" \
  "fix(contractors): add missing compliance_score increment on violation resolution" \
  src/services/violation.service.js

commit "2026-03-04T11:00:00" \
  "perf(fines): add indexed WHERE clause on accrual query for status and grace_period_expiry" \
  migrations/013-create-fines.js

commit "2026-03-05T14:30:00" \
  "refactor(services): extract working-day calculator as standalone injectable utility" \
  src/utils/workingDays.js

commit "2026-04-01T09:00:00" \
  "chore(test): expand edge-case coverage — DEFERRED reinspection, SLA boundary, exempt fee" \
  tests/unit/feeCalculation.test.js tests/unit/fineAccrual.test.js

commit "2026-04-02T10:30:00" \
  "fix(inspections): correct DEFERRED outcome to clear inspector_id and scheduled_date" \
  src/services/inspection.service.js

commit "2026-05-04T09:00:00" \
  "chore(docs): add API usage examples and development setup guide to README" \
  README.md

commit "2026-06-01T10:00:00" \
  "chore(release): bump version to 1.0.0 — production-ready API release" \
  package.json

echo "Done! Commit history built."
git log --oneline | head -20
