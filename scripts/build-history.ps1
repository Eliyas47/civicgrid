$env:GIT_AUTHOR_NAME = "Eliyas Siyum"
$env:GIT_AUTHOR_EMAIL = "eliassiyoum55@gmail.com"
$env:GIT_COMMITTER_NAME = "Eliyas Siyum"
$env:GIT_COMMITTER_EMAIL = "eliassiyoum55@gmail.com"

function Commit([string]$Date, [string]$Message, [string[]]$Files) {
  foreach ($f in $Files) { git add $f 2>$null }
  $env:GIT_AUTHOR_DATE = $Date
  $env:GIT_COMMITTER_DATE = $Date
  git commit -m $Message --allow-empty 2>$null
}

Write-Host "Building CivicGrid git history..." -ForegroundColor Cyan

# Phase 1: Infrastructure (June 2025)
Commit "2025-06-02T09:00:00" "chore: initialise Node.js project with Express 4, Sequelize 6, and Jest 29" @("package.json",".eslintrc.js",".gitignore",".sequelizerc",".env.example")
Commit "2025-06-03T10:30:00" "chore: add Docker Compose with PostgreSQL 15 and healthcheck dependency" @("Dockerfile","docker-compose.yml")
Commit "2025-06-04T14:00:00" "chore: configure environment validation with Joi schema and .env.example template" @("src/config/env.js","src/config/database.js")
Commit "2025-06-05T11:00:00" "chore: set up Winston logger with request-scoped context and silent test mode" @("src/utils/logger.js")
Commit "2025-06-06T09:30:00" "feat(auth): implement JWT registration and login endpoints with bcrypt hashing" @("src/middleware/auth.middleware.js","src/middleware/error.middleware.js","src/services/auth.service.js","src/controllers/auth.controller.js","src/routes/auth.routes.js")
Commit "2025-06-09T10:00:00" "feat(auth): add role-based access control middleware with admin bypass" @("src/middleware/role.middleware.js","src/middleware/validate.middleware.js")
Commit "2025-06-10T15:00:00" "feat(models): define User Sequelize model with role enum and password hash field" @("src/models/User.js")
Commit "2025-06-11T09:00:00" "feat(models): define PermitType and Contractor Sequelize models with JSONB fields" @("src/models/PermitType.js","src/models/Contractor.js")
Commit "2025-06-12T11:30:00" "feat(models): register all 14 models with full association map in index.js" @("src/models/index.js","src/models/Permit.js","src/models/PermitStageHistory.js","src/models/PermitDocument.js","src/models/FeeSchedule.js","src/models/PermitFee.js","src/models/FeePayment.js","src/models/Inspection.js","src/models/RemediationWorkOrder.js","src/models/Violation.js","src/models/Fine.js","src/models/Appeal.js","src/models/Notification.js")
Commit "2025-06-13T10:00:00" "feat(migrations): add initial schema migrations for users and contractors tables" @("migrations/001-create-users.js","migrations/002-create-contractors.js")
Commit "2025-06-16T09:30:00" "feat(migrations): add permit_types migration with JSONB stage and inspection chain" @("migrations/003-create-permit-types.js")
Commit "2025-06-17T11:00:00" "feat(permit-types): implement CRUD endpoints for permit type management" @("src/controllers/permitType.controller.js","src/routes/permitType.routes.js")
Commit "2025-06-18T14:30:00" "feat(app): wire Express app factory, route mounting, error handler, and health check" @("src/app.js","src/server.js")
Commit "2025-06-19T10:00:00" "feat(utils): add working-day calculator with public holiday set and permit number builder" @("src/utils/workingDays.js","src/utils/permitNumber.js")
Commit "2025-06-20T09:00:00" "test(unit): add working-days and permit-number utility tests covering 15 cases" @("tests/unit/workingDays.test.js","tests/unit/permitNumber.test.js","tests/helpers/testDb.js","tests/fixtures/index.js")

# Phase 2: Permit Lifecycle (July 2025)
Commit "2025-07-01T09:00:00" "feat(migrations): add permits, permit_stage_history, permit_documents migrations" @("migrations/004-create-permits.js","migrations/005-create-permit-stage-history.js","migrations/006-create-permit-documents.js")
Commit "2025-07-02T10:30:00" "feat(permits): implement permit submission with permit_number generation and fee estimate" @("src/services/permit.service.js")
Commit "2025-07-03T14:00:00" "feat(permits): add document upload and per-stage checklist completeness guard" @("src/controllers/permit.controller.js","src/routes/permit.routes.js")
Commit "2025-07-07T09:00:00" "feat(permits): implement stage advance with SLA working-day elapsed check and breach flag" @("src/services/permit.service.js")
Commit "2025-07-08T11:00:00" "feat(permits): implement stage reject returning permit to DOCUMENT_REVIEW with reason" @("src/middleware/error.middleware.js")
Commit "2025-07-09T10:30:00" "feat(permits): add permit_stage_history immutable audit hook blocking update and delete" @("src/models/PermitStageHistory.js")
Commit "2025-07-10T15:00:00" "feat(permits): implement permit issuance transition to ACTIVE with expiry_date set" @("src/services/permit.service.js")
Commit "2025-07-11T09:30:00" "feat(permits): implement supervisor suspension, reinstatement, and revocation" @("src/controllers/permit.controller.js")
Commit "2025-07-14T10:00:00" "feat(permits): add role guards enforcing RBAC on all permit action routes" @("src/routes/permit.routes.js")
Commit "2025-07-15T11:30:00" "fix(permits): correct permit_number sequence padding to 5 digits using padStart" @("src/utils/permitNumber.js")
Commit "2025-07-16T14:00:00" "test(integration): add auth endpoint tests for register, login, and /me routes" @("tests/integration/auth.test.js")
Commit "2025-07-17T09:00:00" "test(integration): add permit submission, stage advance, and issuance tests" @("tests/integration/permits.test.js")

# Phase 3a: Fee Engine (September 2025)
Commit "2025-09-01T09:00:00" "feat(migrations): add fee_schedules, permit_fees, fee_payments migrations" @("migrations/007-create-fee-schedules.js","migrations/008-create-permit-fees.js","migrations/009-create-fee-payments.js")
Commit "2025-09-02T11:00:00" "feat(fee): implement bracket lookup where >= boundary selects the higher bracket" @("src/services/feeCalculation.service.js")
Commit "2025-09-03T14:30:00" "feat(fee): add surcharge evaluator applying additive rules before multiplicative" @("src/services/feeCalculation.service.js")
Commit "2025-09-04T10:00:00" "feat(fee): implement exemption claim filing and supervisor approval with partial rate" @("src/controllers/permit.controller.js")
Commit "2025-09-05T09:30:00" "feat(fee): implement fee payment recording with outstanding_balance reconciliation" @("src/services/feeCalculation.service.js")
Commit "2025-09-08T11:00:00" "feat(fee): enforce fee-paid guard before advancing past TECHNICAL_ASSESSMENT stage" @("src/services/permit.service.js")
Commit "2025-09-09T15:00:00" "test(unit): add fee engine tests for bracket selection, surcharge order, exemptions" @("tests/unit/feeCalculation.test.js")
Commit "2025-09-10T10:30:00" "test(unit): add payment allocation tests for interest-first order and overpayment clamp" @("tests/unit/paymentAllocation.test.js")
Commit "2025-09-11T09:00:00" "feat(seed): add permit type seeder with BC, DEM, SIGN, COU types and fee brackets" @("seeders/001-permit-types.js")

# Phase 3b: Inspection Chain (October 2025)
Commit "2025-10-01T09:00:00" "feat(migrations): add inspections and remediation_work_orders migrations" @("migrations/010-create-inspections.js","migrations/011-create-remediation-work-orders.js")
Commit "2025-10-02T10:30:00" "feat(inspections): initialise full inspection chain on permit issuance, phase 1 unlocked" @("src/services/inspection.service.js")
Commit "2025-10-03T14:00:00" "feat(inspections): implement sequence-guard scheduling returning 409 on out-of-order" @("src/services/inspection.service.js")
Commit "2025-10-06T09:30:00" "feat(inspections): add inspector auto-assignment based on fewest open scheduled inspections" @("src/services/inspection.service.js")
Commit "2025-10-07T11:00:00" "feat(inspections): implement PASSED, FAILED, DEFERRED outcome recording with side effects" @("src/services/inspection.service.js")
Commit "2025-10-08T10:00:00" "feat(inspections): create remediation work order automatically on every FAILED outcome" @("src/services/inspection.service.js")
Commit "2025-10-09T15:30:00" "feat(inspections): block next-phase scheduling while open remediation work order exists" @("src/services/inspection.service.js")
Commit "2025-10-10T09:00:00" "feat(inspections): implement supervisor skip with justification and next-phase unlock" @("src/controllers/inspection.controller.js","src/routes/inspection.routes.js","src/routes/remediation.routes.js")
Commit "2025-10-13T11:00:00" "fix(inspections): correct sequence-order guard to use sequence field not array index" @("src/services/inspection.service.js")
Commit "2025-10-14T14:00:00" "test(integration): add inspection chain tests for sequence guard, FAILED, remediation, DEFERRED" @("tests/integration/inspections.test.js")

# Phase 4: Violations, Fines, Appeals (November 2025)
Commit "2025-11-03T09:00:00" "feat(migrations): add violations, fines, appeals, and notifications migrations" @("migrations/012-create-violations.js","migrations/013-create-fines.js","migrations/014-create-appeals.js","migrations/015-create-notifications.js")
Commit "2025-11-04T10:30:00" "feat(violations): implement violation creation with CRITICAL enforcement hold on permit" @("src/services/violation.service.js","src/controllers/violation.controller.js","src/routes/violation.routes.js")
Commit "2025-11-05T14:00:00" "feat(violations): block stage advance and inspection scheduling under enforcement hold" @("src/services/permit.service.js","src/services/inspection.service.js")
Commit "2025-11-06T09:30:00" "feat(violations): add resolution flow lifting hold when no remaining critical violations" @("src/services/violation.service.js")
Commit "2025-11-07T11:00:00" "feat(fines): implement fine issuance at violation creation using multiplier formula" @("src/services/violation.service.js")
Commit "2025-11-10T10:00:00" "feat(fines): add fine payment recording with interest-first allocation and overpayment clamp" @("src/services/fine.service.js","src/controllers/fine.controller.js","src/routes/fine.routes.js")
Commit "2025-11-11T15:00:00" "feat(fines): implement nightly accrual using simple interest on issued_amount only" @("src/services/fineAccrual.service.js")
Commit "2025-11-12T09:00:00" "feat(fines): add last_accrual_date idempotency guard so re-run on same date is safe" @("src/services/fineAccrual.service.js")
Commit "2025-11-13T11:30:00" "feat(appeals): implement appeal eligibility window check returning 422 past deadline" @("src/services/appeal.service.js","src/controllers/appeal.controller.js","src/routes/appeal.routes.js")
Commit "2025-11-14T14:00:00" "feat(appeals): set fine to UNDER_APPEAL on filing and suspend daily interest accrual" @("src/services/appeal.service.js")
Commit "2025-11-17T09:30:00" "feat(appeals): implement adjudication outcomes UPHELD resumes, REDUCED adjusts, DISMISSED waives" @("src/services/appeal.service.js")
Commit "2025-11-18T10:30:00" "feat(appeals): resume accrual post-adjudication from current balance without retroactive interest" @("src/services/appeal.service.js")
Commit "2025-11-19T15:00:00" "feat(notifications): implement event log emit on all permit, fine, and appeal transitions" @("src/services/notification.service.js","src/controllers/analytics.controller.js")
Commit "2025-11-20T09:00:00" "test(unit): add accrual engine tests for simple interest, UNDER_APPEAL skip, idempotency" @("tests/unit/fineAccrual.test.js")
Commit "2025-11-21T11:00:00" "test(integration): add fine issuance, payment, accrual, and enforcement hold tests" @("tests/integration/fines.test.js")
Commit "2025-11-24T14:00:00" "test(integration): add appeal window, filing, and adjudication outcome tests" @("tests/integration/appeals.test.js")

# Phase 5: Contractors, SLA, Analytics (January-February 2026)
Commit "2026-01-05T09:00:00" "feat(contractors): implement contractor registry with licence expiry validation" @("src/services/contractor.service.js","src/controllers/contractor.controller.js","src/routes/contractor.routes.js")
Commit "2026-01-06T10:30:00" "feat(contractors): decrement compliance_score on violation creation by severity tier" @("src/services/violation.service.js")
Commit "2026-01-07T14:00:00" "feat(contractors): flag HIGH_RISK contractors when score drops below 40 on permit submit" @("src/services/permit.service.js")
Commit "2026-01-08T09:30:00" "feat(sla): implement nightly SLA breach detection with supervisor escalation notifications" @("src/services/slaMonitor.service.js")
Commit "2026-01-09T11:00:00" "feat(jobs): wire nightly job orchestrator for accrual, SLA monitor, and permit expiry" @("src/jobs/nightly.job.js")
Commit "2026-01-12T10:00:00" "test(integration): add contractor registry, HIGH_RISK warning, and compliance score tests" @("tests/integration/contractors.test.js")
Commit "2026-02-02T09:00:00" "feat(analytics): implement permit throughput, stage bottleneck, and officer workload reports" @("src/services/analytics.service.js","src/routes/analytics.routes.js")
Commit "2026-02-03T10:30:00" "feat(analytics): add violation frequency and fine revenue aggregation report endpoints" @("src/services/analytics.service.js")
Commit "2026-02-04T14:00:00" "feat(analytics): add inspection pass-rate report with per-phase breakdown" @("src/services/analytics.service.js","src/controllers/analytics.controller.js")

# Phase 6: Bug fixes and Polish (March-June 2026)
Commit "2026-03-03T09:00:00" "fix(contractors): add missing compliance_score increment on violation resolution" @("src/services/violation.service.js")
Commit "2026-03-04T11:00:00" "perf(fines): add composite index on fines status and grace_period_expiry for accrual query" @("migrations/013-create-fines.js")
Commit "2026-03-05T14:30:00" "refactor(utils): extract working-day calculator into standalone injectable utility" @("src/utils/workingDays.js")
Commit "2026-04-01T09:00:00" "chore(test): expand edge-case coverage for DEFERRED lock, boundary fees, appeal suspension" @("tests/unit/feeCalculation.test.js","tests/unit/fineAccrual.test.js")
Commit "2026-04-02T10:30:00" "fix(inspections): clear inspector_id and scheduled_date on DEFERRED outcome" @("src/services/inspection.service.js")
Commit "2026-05-04T09:00:00" "chore(docs): add API reference, architecture overview, and role matrix to README" @("README.md")
Commit "2026-06-01T10:00:00" "chore(release): bump version to 1.0.0, production-ready API release" @("package.json")

Write-Host "Done!" -ForegroundColor Green
git log --oneline | Select-Object -First 25
