import { Router } from 'express'
import { query } from 'express-validator'
import { knex } from '../db/knex.js'
import { authenticate, requireRole } from '../middleware/auth.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { body, param } from 'express-validator'
import { recordAudit } from '../utils/audit.js'
import { HttpError } from '../utils/HttpError.js'

const router = Router()

router.get('/admin/overview', authenticate, requireRole('admin'), async (_request, response) => {
  const [users, projects, skills, requests, auditCount] = await Promise.all([
    knex('users').select('id', 'email', 'role', 'display_name', 'active', 'archived_at', 'created_at', 'updated_at').orderBy('created_at', 'desc'),
    knex('projects').select('id', 'user_id', 'title', 'verification_status', 'created_at').orderBy('created_at', 'desc'),
    knex('skills').select('id', 'user_id', 'skill_name', 'proficiency').orderBy('created_at', 'desc'),
    knex('verification_requests')
      .join('users', 'users.id', 'verification_requests.user_id')
      .leftJoin('projects', 'projects.id', 'verification_requests.project_id')
      .leftJoin('certifications', 'certifications.id', 'verification_requests.certification_id')
      .select('verification_requests.id', 'verification_requests.user_id', 'users.display_name as user_name', 'verification_requests.project_id', 'projects.title as project_title', 'verification_requests.certification_id', 'certifications.title as certification_title', 'verification_requests.review_channel', 'verification_requests.status', 'verification_requests.review_notes', 'verification_requests.reviewer_user_id', 'verification_requests.requested_at', 'verification_requests.reviewed_at')
      .orderBy('verification_requests.requested_at', 'desc'),
    knex('audit_logs').count('* as count').first(),
  ])

  response.json({
    overview: {
      userCount: users.length,
      projectCount: projects.length,
      skillCount: skills.length,
      requestCount: requests.length,
      auditCount: Number(auditCount?.count || 0),
    },
    users: users.map((user) => ({ id: user.id, email: user.email, role: user.role, displayName: user.display_name, active: user.active, archivedAt: user.archived_at, createdAt: user.created_at, updatedAt: user.updated_at })),
    projects: projects.map((project) => ({ id: project.id, userId: project.user_id, title: project.title, verificationStatus: project.verification_status, createdAt: project.created_at })),
    requests,
  })
})

router.post('/admin/verification-requests/:id/review', authenticate, requireRole('admin'), [
  param('id').isUUID().withMessage('A valid verification request is required.'),
  body('decision').isIn(['approved', 'rejected']).withMessage('Choose approved or rejected.'),
  body('notes').optional().isString().trim().isLength({ max: 1000 }),
], validateRequest, async (request, response) => {
  const existing = await knex('verification_requests').where({ id: request.params.id, status: 'pending', review_channel: 'admin' }).first()
  if (!existing) throw new HttpError(404, 'That independent verification request is no longer pending.')
  const decision = request.body.decision
  const verificationStatus = decision === 'approved' ? 'admin_verified' : 'draft'
  await knex.transaction(async (transaction) => {
    await transaction('verification_requests').where({ id: existing.id }).update({ status: decision, review_notes: request.body.notes?.trim() || '', reviewer_user_id: request.user.id, reviewed_at: transaction.fn.now() })
    if (existing.project_id) await transaction('projects').where({ id: existing.project_id }).update({ verification_status: verificationStatus, updated_at: transaction.fn.now() })
    if (existing.certification_id) await transaction('certifications').where({ id: existing.certification_id }).update({ verification_status: verificationStatus, updated_at: transaction.fn.now() })
  })
  await recordAudit(knex, request.user.id, `verification.${decision}`, { requestId: existing.id, projectId: existing.project_id, certificationId: existing.certification_id })
  response.json({ request: { id: existing.id, status: decision } })
})

router.get('/admin/subscription-requests', authenticate, requireRole('admin'), async (_request, response) => {
  const [requests, prototypeSubscriptions] = await Promise.all([
    knex('subscription_requests')
      .join('users', 'users.id', 'subscription_requests.user_id')
      .join('subscription_plans', 'subscription_plans.code', 'subscription_requests.plan_code')
      .select('subscription_requests.id', 'subscription_requests.plan_code as planCode', 'subscription_requests.organization_name as organizationName', 'subscription_requests.status', 'subscription_requests.review_notes as reviewNotes', 'subscription_requests.requested_at as requestedAt', 'users.id as userId', 'users.display_name as displayName', 'users.email', 'users.role', 'subscription_plans.name as planName', 'subscription_plans.audience', 'subscription_plans.billing_interval as billingInterval', 'subscription_plans.amount_minor as amountMinor', 'subscription_plans.currency')
      .where({ 'subscription_requests.status': 'pending' })
      .orderBy('subscription_requests.requested_at', 'asc'),
    knex('subscriptions')
      .join('users', 'users.id', 'subscriptions.user_id')
      .join('subscription_plans', 'subscription_plans.code', 'subscriptions.plan_code')
      .select('subscriptions.id', 'subscriptions.status', 'subscriptions.is_prototype as isPrototype', 'subscriptions.current_period_start as periodStart', 'subscriptions.current_period_end as periodEnd', 'subscriptions.created_at as createdAt', 'users.id as userId', 'users.display_name as displayName', 'users.email', 'subscription_plans.name as planName', 'subscription_plans.code as planCode', 'subscription_plans.amount_minor as amountMinor', 'subscription_plans.billing_interval as billingInterval')
      .where({ 'subscriptions.is_prototype': true })
      .orderBy('subscriptions.current_period_start', 'desc'),
  ])
  response.json({ requests, prototypeSubscriptions })
})

router.post('/admin/subscription-requests/:id/review', authenticate, requireRole('admin'), [
  param('id').isUUID().withMessage('A valid subscription request is required.'),
  body('decision').isIn(['approved', 'rejected']).withMessage('Choose approved or rejected.'),
  body('notes').optional().isString().trim().isLength({ max: 1000 }),
  body('periodEnd').optional().isISO8601().withMessage('Enter a valid subscription end date.'),
], validateRequest, async (request, response) => {
  const subscriptionRequest = await knex('subscription_requests').where({ id: request.params.id, status: 'pending' }).first()
  if (!subscriptionRequest) throw new HttpError(404, 'That subscription request is no longer pending.')
  const plan = await knex('subscription_plans').where({ code: subscriptionRequest.plan_code }).first()
  if (!plan) throw new HttpError(404, 'The requested plan is no longer available.')
  if (request.body.decision === 'approved' && plan.billing_interval === 'negotiable' && !request.body.periodEnd) {
    throw new HttpError(400, 'Set the negotiated subscription end date before activating this plan.')
  }

  await knex.transaction(async (transaction) => {
    if (request.body.decision === 'approved') {
      let organizationId = null
      if (plan.audience !== 'individual') {
        const existingMembership = await transaction('organization_memberships')
          .join('organizations', 'organizations.id', 'organization_memberships.organization_id')
          .select('organizations.id')
          .where('organization_memberships.user_id', subscriptionRequest.user_id)
          .where('organization_memberships.member_role', 'owner')
          .where('organizations.type', plan.audience)
          .first()
        if (existingMembership) {
          organizationId = existingMembership.id
        } else {
          const [organization] = await transaction('organizations').insert({ type: plan.audience, name: subscriptionRequest.organization_name, created_by: subscriptionRequest.user_id }).returning('id')
          organizationId = organization.id
          await transaction('organization_memberships').insert({ organization_id: organizationId, user_id: subscriptionRequest.user_id, member_role: 'owner' })
        }
      }

      const periodStart = new Date()
      const periodEnd = request.body.periodEnd
        ? new Date(request.body.periodEnd)
        : new Date(periodStart.getTime())
      if (!request.body.periodEnd) {
        if (plan.billing_interval === 'monthly') periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1)
        else periodEnd.setUTCFullYear(periodEnd.getUTCFullYear() + 1)
      }
      if (periodEnd <= periodStart) throw new HttpError(400, 'The subscription end date must be in the future.')

      const ownerQuery = plan.audience === 'individual' ? { user_id: subscriptionRequest.user_id } : { organization_id: organizationId }
      const existingSubscription = await transaction('subscriptions').where(ownerQuery).first()
      const subscriptionData = {
        user_id: plan.audience === 'individual' ? subscriptionRequest.user_id : null,
        organization_id: organizationId,
        plan_code: plan.code,
        tier: plan.audience === 'individual' ? 'applicant' : plan.audience,
        status: 'active',
        current_period_start: periodStart,
        current_period_end: periodEnd,
        canceled_at: null,
        updated_at: transaction.fn.now(),
      }
      if (existingSubscription) await transaction('subscriptions').where({ id: existingSubscription.id }).update(subscriptionData)
      else await transaction('subscriptions').insert(subscriptionData)
    }

    await transaction('subscription_requests').where({ id: subscriptionRequest.id }).update({
      status: request.body.decision,
      review_notes: request.body.notes?.trim() || '',
      reviewer_user_id: request.user.id,
      reviewed_at: transaction.fn.now(),
    })
  })

  await recordAudit(knex, request.user.id, `subscription.${request.body.decision}`, { requestId: subscriptionRequest.id, planCode: plan.code })
  response.json({ request: { id: subscriptionRequest.id, status: request.body.decision } })
})

const accountParam = param('id').isUUID().withMessage('A valid account ID is required.')

router.post('/admin/accounts/:id/status', authenticate, requireRole('admin'), [accountParam, body('action').isIn(['suspend', 'restore', 'archive']).withMessage('Choose suspend, restore, or archive.')], validateRequest, async (request, response) => {
  if (request.params.id === request.user.id) throw new HttpError(400, 'You cannot change the status of your own admin account.')
  const account = await knex('users').where({ id: request.params.id }).first()
  if (!account) throw new HttpError(404, 'That account does not exist.')

  const action = request.body.action
  const updates = action === 'restore'
    ? { active: true, archived_at: null, updated_at: knex.fn.now() }
    : action === 'suspend'
      ? { active: false, archived_at: null, updated_at: knex.fn.now() }
      : { active: false, archived_at: knex.fn.now(), updated_at: knex.fn.now() }

  await knex('users').where({ id: account.id }).update(updates)
  await knex('refresh_tokens').where({ user_id: account.id }).whereNull('revoked_at').update({ revoked_at: knex.fn.now() })
  await recordAudit(knex, request.user.id, `account.${action}`, { targetUserId: account.id })
  response.json({ account: { id: account.id, active: updates.active, archivedAt: updates.archived_at } })
})

router.post('/admin/accounts/:id/role', authenticate, requireRole('admin'), [accountParam, body('role').isIn(['user', 'student', 'applicant', 'mentor', 'university', 'recruiter', 'admin']).withMessage('Choose a valid account role.')], validateRequest, async (request, response) => {
  if (request.params.id === request.user.id) throw new HttpError(400, 'You cannot change your own admin role.')
  const account = await knex('users').where({ id: request.params.id }).first()
  if (!account) throw new HttpError(404, 'That account does not exist.')
  await knex('users').where({ id: account.id }).update({ role: request.body.role, updated_at: knex.fn.now() })
  await recordAudit(knex, request.user.id, 'account.role_changed', { targetUserId: account.id, role: request.body.role })
  response.json({ account: { id: account.id, role: request.body.role } })
})

router.delete('/admin/accounts/:id', authenticate, requireRole('admin'), [accountParam], validateRequest, async (request, response) => {
  if (request.params.id === request.user.id) throw new HttpError(400, 'You cannot delete your own admin account.')
  const account = await knex('users').where({ id: request.params.id }).first()
  if (!account) throw new HttpError(404, 'That account does not exist.')
  await knex.transaction(async (transaction) => {
    await recordAudit(transaction, request.user.id, 'account.deleted', { targetUserId: account.id })
    await transaction('users').where({ id: account.id }).del()
  })
  response.status(204).end()
})

router.get('/admin/audit-logs', authenticate, requireRole('admin'), [
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('offset').optional().isInt({ min: 0 }).toInt(),
], validateRequest, async (request, response) => {
  const limit = Number(request.query.limit || 50)
  const offset = Number(request.query.offset || 0)
  const logs = await knex('audit_logs').select('id', 'user_id', 'action', 'metadata', 'timestamp').orderBy('timestamp', 'desc').limit(limit).offset(offset)
  response.json({ logs, limit, offset })
})

export default router