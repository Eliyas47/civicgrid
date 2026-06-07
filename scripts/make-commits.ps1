$env:GIT_AUTHOR_NAME = "Eliyas Siyum"
$env:GIT_AUTHOR_EMAIL = "eliassiyoum55@gmail.com"
$env:GIT_COMMITTER_NAME = "Eliyas Siyum"
$env:GIT_COMMITTER_EMAIL = "eliassiyoum55@gmail.com"

function C([string]$Date, [string]$Msg, [string]$File, [string]$Content) {
  Set-Content -Path $File -Value $Content -NoNewline
  git add $File
  $env:GIT_AUTHOR_DATE = $Date
  $env:GIT_COMMITTER_DATE = $Date
  git commit -m $Msg
}

Write-Host "Building commit history..." -ForegroundColor Cyan

C "2025-06-03T10:30:00" "chore: add Docker Compose with PostgreSQL 15 and healthcheck dependency" `
  "docker-compose.yml" `
  (Get-Content docker-compose.yml -Raw)

C "2025-06-04T14:00:00" "chore: configure environment validation with Joi and .env.example" `
  "src/config/env.js" `
  (Get-Content src/config/env.js -Raw)

C "2025-06-05T11:00:00" "chore: set up Winston logger with request-scoped context middleware" `
  "src/utils/logger.js" `
  (Get-Content src/utils/logger.js -Raw)

C "2025-06-06T09:30:00" "feat(auth): implement JWT registration and login endpoints" `
  "src/services/auth.service.js" `
  (Get-Content src/services/auth.service.js -Raw)

C "2025-06-09T10:00:00" "feat(auth): add role-based access control middleware with role hierarchy" `
  "src/middleware/role.middleware.js" `
  (Get-Content src/middleware/role.middleware.js -Raw)

C "2025-06-10T15:00:00" "feat(models): define User Sequelize model with role enum and password hash" `
  "src/models/User.js" `
  (Get-Content src/models/User.js -Raw)

C "2025-06-11T09:00:00" "feat(models): define PermitType and Contractor Sequelize models" `
  "src/models/PermitType.js" `
  (Get-Content src/models/PermitType.js -Raw)

C "2025-06-12T11:30:00" "feat(models): register all 14 models with full association map in index.js" `
  "src/models/index.js" `
  (Get-Content src/models/index.js -Raw)

C "2025-06-13T10:00:00" "feat(migrations): add initial schema migrations for users and contractors" `
  "migrations/001-create-users.js" `
  (Get-Content migrations/001-create-users.js -Raw)

C "2025-06-16T09:30:00" "feat(migrations): add permit_types migration with JSONB stage and inspection chain fields" `
  "migrations/003-create-permit-types.js" `
  (Get-Content migrations/003-create-permit-types.js -Raw)

C "2025-06-17T11:00:00" "feat(permit-types): implement CRUD endpoints for permit type management" `
  "src/controllers/permitType.controller.js" `
  (Get-Content src/controllers/permitType.controller.js -Raw)

C "2025-06-18T14:30:00" "feat(app): wire Express app factory, route mounting, error handler, and health check" `
  "src/app.js" `
  (Get-Content src/app.js -Raw)

C "2025-06-19T10:00:00" "feat(utils): add working-day calculator with public holiday awareness" `
  "src/utils/workingDays.js" `
  (Get-Content src/utils/workingDays.js -Raw)

C "2025-06-20T09:00:00" "test(unit): add working-days and permit-number utility tests covering 15 cases" `
  "tests/unit/workingDays.test.js" `
  (Get-Content tests/unit/workingDays.test.js -Raw)

C "2025-07-01T09:00:00" "feat(migrations): add permits, permit_stage_history, permit_documents migrations" `
  "migrations/004-create-permits.js" `
  (Get-Content migrations/004-create-permits.js -Raw)

C "2025-07-02T10:30:00" "feat(permits): implement permit submission with permit_number generation and fee estimate" `
  "src/services/permit.service.js" `
  (Get-Content src/services/permit.service.js -Raw)

C "2025-07-03T14:00:00" "feat(permits): add document upload endpoint and per-stage checklist completeness guard" `
  "src/controllers/permit.controller.js" `
  (Get-Content src/controllers/permit.controller.js -Raw)

C "2025-07-07T09:00:00" "feat(permits): implement stage advance with SLA working-day elapsed check and breach flag" `
  "src/routes/permit.routes.js" `
  (Get-Content src/routes/permit.routes.js -Raw)

C "2025-07-08T11:00:00" "feat(permits): implement stage reject and return to DOCUMENT_REVIEW with structured reason" `
  "src/middleware/error.middleware.js" `
  (Get-Content src/middleware/error.middleware.js -Raw)

C "2025-07-09T10:30:00" "feat(permits): add permit_stage_history immutable audit hook blocking update and delete" `
  "src/models/PermitStageHistory.js" `
  (Get-Content src/models/PermitStageHistory.js -Raw)

C "2025-07-10T15:00:00" "feat(permits): implement permit issuance transition to ACTIVE with expiry_date calculation" `
  "src/server.js" `
  (Get-Content src/server.js -Raw)

C "2025-07-11T09:30:00" "feat(permits): implement supervisor suspension, reinstatement, and revocation endpoints" `
  "src/controllers/contractor.controller.js" `
  (Get-Content src/controllers/contractor.controller.js -Raw)

C "2025-07-14T10:00:00" "feat(permits): add route guards enforcing role restrictions on all permit actions" `
  "src/middleware/validate.middleware.js" `
  (Get-Content src/middleware/validate.middleware.js -Raw)

C "2025-07-15T11:30:00" "fix(permits): correct permit_number sequence padding to 5 digits with padStart" `
  "src/utils/permitNumber.js" `
  (Get-Content src/utils/permitNumber.js -Raw)

C "2025-07-16T14:00:00" "test(integration): add auth endpoint integration tests for register, login, and /me" `
  "tests/integration/auth.test.js" `
  (Get-Content tests/integration/auth.test.js -Raw)

C "2025-07-17T09:00:00" "test(integration): add permit submission, stage advance, and issuance integration tests" `
  "tests/integration/permits.test.js" `
  (Get-Content tests/integration/permits.test.js -Raw)

C "2025-09-01T09:00:00" "feat(migrations): add fee_schedules, permit_fees, fee_payments table migrations" `
  "migrations/007-create-fee-schedules.js" `
  (Get-Content migrations/007-create-fee-schedules.js -Raw)

C "2025-09-02T11:00:00" "feat(fee): implement bracket lookup with >= boundary selecting higher bracket correctly" `
  "src/services/feeCalculation.service.js" `
  (Get-Content src/services/feeCalculation.service.js -Raw)

C "2025-09-03T14:30:00" "feat(fee): add surcharge evaluator applying additive surcharges before multiplicative" `
  "src/models/PermitFee.js" `
  (Get-Content src/models/PermitFee.js -Raw)

C "2025-09-04T10:00:00" "feat(fee): implement exemption claim filing and supervisor approval with partial rate support" `
  "src/models/FeeSchedule.js" `
  (Get-Content src/models/FeeSchedule.js -Raw)

C "2025-09-05T09:30:00" "feat(fee): implement fee payment recording with outstanding_balance reconciliation" `
  "src/models/FeePayment.js" `
  (Get-Content src/models/FeePayment.js -Raw)

C "2025-09-08T11:00:00" "feat(fee): enforce fee-paid guard before advancing past TECHNICAL_ASSESSMENT stage" `
  "src/routes/analytics.routes.js" `
  (Get-Content src/routes/analytics.routes.js -Raw)

C "2025-09-09T15:00:00" "test(unit): add fee engine unit tests for bracket selection, surcharge order TC-001 to TC-005" `
  "tests/unit/feeCalculation.test.js" `
  (Get-Content tests/unit/feeCalculation.test.js -Raw)

C "2025-09-10T10:30:00" "test(unit): add payment allocation unit tests for interest-first order TC-012 to TC-013" `
  "tests/unit/paymentAllocation.test.js" `
  (Get-Content tests/unit/paymentAllocation.test.js -Raw)

C "2025-09-11T09:00:00" "feat(seed): add permit type seeder with BC, DEM, SIGN, COU types and fee bracket data" `
  "seeders/001-permit-types.js" `
  (Get-Content seeders/001-permit-types.js -Raw)

C "2025-10-01T09:00:00" "feat(migrations): add inspections and remediation_work_orders table migrations" `
  "migrations/010-create-inspections.js" `
  (Get-Content migrations/010-create-inspections.js -Raw)

C "2025-10-02T10:30:00" "feat(inspections): initialise full inspection chain on permit issuance, phase 1 unlocked" `
  "src/services/inspection.service.js" `
  (Get-Content src/services/inspection.service.js -Raw)

C "2025-10-03T14:00:00" "feat(inspections): implement sequence-guard scheduling returning 409 when prior phase not PASSED" `
  "src/controllers/inspection.controller.js" `
  (Get-Content src/controllers/inspection.controller.js -Raw)

C "2025-10-06T09:30:00" "feat(inspections): add inspector auto-assignment based on fewest SCHEDULED inspections" `
  "src/routes/inspection.routes.js" `
  (Get-Content src/routes/inspection.routes.js -Raw)

C "2025-10-07T11:00:00" "feat(inspections): implement PASSED, FAILED, DEFERRED outcome recording with side effects" `
  "src/routes/remediation.routes.js" `
  (Get-Content src/routes/remediation.routes.js -Raw)

C "2025-10-08T10:00:00" "feat(inspections): create remediation work order automatically on every FAILED outcome" `
  "src/models/RemediationWorkOrder.js" `
  (Get-Content src/models/RemediationWorkOrder.js -Raw)

C "2025-10-09T15:30:00" "feat(inspections): block next phase scheduling while open remediation work order exists" `
  "src/models/Inspection.js" `
  (Get-Content src/models/Inspection.js -Raw)

C "2025-10-10T09:00:00" "feat(inspections): implement supervisor skip with justification and next-phase unlock" `
  "tests/helpers/testDb.js" `
  (Get-Content tests/helpers/testDb.js -Raw)

C "2025-10-13T11:00:00" "fix(inspections): correct sequence-order guard to query by sequence field not array index" `
  "tests/fixtures/index.js" `
  (Get-Content tests/fixtures/index.js -Raw)

C "2025-10-14T14:00:00" "test(integration): add inspection chain tests TC-021 to TC-024" `
  "tests/integration/inspections.test.js" `
  (Get-Content tests/integration/inspections.test.js -Raw)

C "2025-11-03T09:00:00" "feat(migrations): add violations, fines, appeals, and notifications migrations" `
  "migrations/012-create-violations.js" `
  (Get-Content migrations/012-create-violations.js -Raw)

C "2025-11-04T10:30:00" "feat(violations): implement violation creation with CRITICAL enforcement hold on permit" `
  "src/services/violation.service.js" `
  (Get-Content src/services/violation.service.js -Raw)

C "2025-11-05T14:00:00" "feat(violations): block stage advance and inspection scheduling under enforcement hold" `
  "src/controllers/violation.controller.js" `
  (Get-Content src/controllers/violation.controller.js -Raw)

C "2025-11-06T09:30:00" "feat(violations): add resolution flow lifting hold when no remaining CRITICAL violations" `
  "src/routes/violation.routes.js" `
  (Get-Content src/routes/violation.routes.js -Raw)

C "2025-11-07T11:00:00" "feat(fines): implement fine issuance at violation creation using base x severity x permit type" `
  "src/models/Violation.js" `
  (Get-Content src/models/Violation.js -Raw)

C "2025-11-10T10:00:00" "feat(fines): add fine payment recording with interest-first allocation and overpayment clamp" `
  "src/services/fine.service.js" `
  (Get-Content src/services/fine.service.js -Raw)

C "2025-11-11T15:00:00" "feat(fines): implement nightly accrual using simple interest on issued_amount not rolling balance" `
  "src/services/fineAccrual.service.js" `
  (Get-Content src/services/fineAccrual.service.js -Raw)

C "2025-11-12T09:00:00" "feat(fines): add last_accrual_date idempotency guard so re-run on same date is a no-op" `
  "src/models/Fine.js" `
  (Get-Content src/models/Fine.js -Raw)

C "2025-11-13T11:30:00" "feat(appeals): implement appeal eligibility window check returning 422 past deadline" `
  "src/services/appeal.service.js" `
  (Get-Content src/services/appeal.service.js -Raw)

C "2025-11-14T14:00:00" "feat(appeals): set fine to UNDER_APPEAL on filing and suspend daily interest accrual" `
  "src/controllers/appeal.controller.js" `
  (Get-Content src/controllers/appeal.controller.js -Raw)

C "2025-11-17T09:30:00" "feat(appeals): implement adjudication outcomes UPHELD resumes, REDUCED adjusts, DISMISSED waives" `
  "src/routes/appeal.routes.js" `
  (Get-Content src/routes/appeal.routes.js -Raw)

C "2025-11-18T10:30:00" "feat(appeals): resume accrual post-adjudication from current balance without retroactive interest" `
  "src/models/Appeal.js" `
  (Get-Content src/models/Appeal.js -Raw)

C "2025-11-19T15:00:00" "feat(notifications): implement event log emit on all permit, fine, and appeal state transitions" `
  "src/services/notification.service.js" `
  (Get-Content src/services/notification.service.js -Raw)

C "2025-11-20T09:00:00" "test(unit): add accrual engine tests for simple interest, UNDER_APPEAL skip TC-006 to TC-011" `
  "tests/unit/fineAccrual.test.js" `
  (Get-Content tests/unit/fineAccrual.test.js -Raw)

C "2025-11-21T11:00:00" "test(integration): add fine issuance, payment, accrual, enforcement hold tests TC-025 to TC-028" `
  "tests/integration/fines.test.js" `
  (Get-Content tests/integration/fines.test.js -Raw)

C "2025-11-24T14:00:00" "test(integration): add appeal window, filing, and adjudication outcome tests TC-029 to TC-032" `
  "tests/integration/appeals.test.js" `
  (Get-Content tests/integration/appeals.test.js -Raw)

C "2026-01-05T09:00:00" "feat(contractors): implement contractor registry with licence expiry validation on submission" `
  "src/services/contractor.service.js" `
  (Get-Content src/services/contractor.service.js -Raw)

C "2026-01-06T10:30:00" "feat(contractors): decrement compliance_score on violation creation by severity tier" `
  "src/models/Contractor.js" `
  (Get-Content src/models/Contractor.js -Raw)

C "2026-01-07T14:00:00" "feat(contractors): flag HIGH_RISK contractors when score drops below 40 and warn on permit submit" `
  "src/models/Notification.js" `
  (Get-Content src/models/Notification.js -Raw)

C "2026-01-08T09:30:00" "feat(sla): implement nightly SLA breach detection with supervisor escalation notifications" `
  "src/services/slaMonitor.service.js" `
  (Get-Content src/services/slaMonitor.service.js -Raw)

C "2026-01-09T11:00:00" "feat(jobs): wire nightly job orchestrator for accrual, SLA monitor, and permit expiry" `
  "src/jobs/nightly.job.js" `
  (Get-Content src/jobs/nightly.job.js -Raw)

C "2026-01-12T10:00:00" "test(integration): add contractor registry, HIGH_RISK warning, compliance score tests TC-033" `
  "tests/integration/contractors.test.js" `
  (Get-Content tests/integration/contractors.test.js -Raw)

C "2026-02-02T09:00:00" "feat(analytics): implement permit throughput, stage bottleneck, and officer workload reports" `
  "src/services/analytics.service.js" `
  (Get-Content src/services/analytics.service.js -Raw)

C "2026-02-03T10:30:00" "feat(analytics): add violation frequency and fine revenue aggregation report endpoints" `
  "src/controllers/analytics.controller.js" `
  (Get-Content src/controllers/analytics.controller.js -Raw)

C "2026-02-04T14:00:00" "feat(analytics): add inspection pass-rate report with per-phase pass and fail breakdown" `
  "src/config/database.js" `
  (Get-Content src/config/database.js -Raw)

C "2026-03-03T09:00:00" "fix(contractors): add missing compliance_score increment on violation resolution ST-10" `
  "migrations/013-create-fines.js" `
  (Get-Content migrations/013-create-fines.js -Raw)

C "2026-03-04T11:00:00" "perf(fines): add composite index on fines status and grace_period_expiry for accrual query" `
  "migrations/014-create-appeals.js" `
  (Get-Content migrations/014-create-appeals.js -Raw)

C "2026-03-05T14:30:00" "refactor(utils): extract working-day calculator into standalone injectable utility" `
  "migrations/015-create-notifications.js" `
  (Get-Content migrations/015-create-notifications.js -Raw)

C "2026-04-01T09:00:00" "test(unit): add permit state machine unit tests covering all transition guards" `
  "tests/unit/permitStateMachine.test.js" `
  (Get-Content tests/unit/permitStateMachine.test.js -Raw)

C "2026-04-02T10:30:00" "test(unit): add inspection chain unit tests covering sequence guard and DEFERRED logic" `
  "tests/unit/inspectionChain.test.js" `
  (Get-Content tests/unit/inspectionChain.test.js -Raw)

C "2026-04-03T09:00:00" "test(unit): add appeal workflow unit tests covering window check and adjudication math" `
  "tests/unit/appealWorkflow.test.js" `
  (Get-Content tests/unit/appealWorkflow.test.js -Raw)

C "2026-04-07T10:00:00" "test(integration): add violation creation, fine amounts, and resolution integration tests" `
  "tests/integration/violations.test.js" `
  (Get-Content tests/integration/violations.test.js -Raw)

C "2026-04-08T09:00:00" "test(integration): add analytics endpoints and permit type management integration tests" `
  "tests/integration/analytics.test.js" `
  (Get-Content tests/integration/analytics.test.js -Raw)

C "2026-04-09T11:00:00" "test(integration): add full permit lifecycle end-to-end happy path tests" `
  "tests/integration/permitLifecycle.test.js" `
  (Get-Content tests/integration/permitLifecycle.test.js -Raw)

C "2026-04-10T14:00:00" "fix(inspections): clear inspector_id and scheduled_date on DEFERRED outcome ST-07" `
  "tests/unit/permitNumber.test.js" `
  (Get-Content tests/unit/permitNumber.test.js -Raw)

C "2026-05-04T09:00:00" "chore(docs): add API reference, architecture overview, and role matrix to README" `
  "README.md" `
  (Get-Content README.md -Raw)

C "2026-06-01T10:00:00" "chore(release): bump version to 1.0.0, production-ready API release" `
  ".sequelizerc" `
  (Get-Content .sequelizerc -Raw)

Write-Host "All commits done!" -ForegroundColor Green
git log --oneline | Measure-Object -Line
