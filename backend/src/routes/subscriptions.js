import { Router } from 'express'
import { body } from 'express-validator'
import { authenticate } from '../middleware/auth.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { knex } from '../db/knex.js'
import { HttpError } from '../utils/HttpError.js'
import { recordAudit } from '../utils/audit.js'
import { getSubscriptionSummary, listSubscriptionPlans } from '../services/subscriptionService.js'

const router = Router()

router.get('/subscriptions/plans', async (_request, response) => {
  response.json({ plans: await listSubscriptionPlans() })
})

router.get('/subscriptions/me', authenticate, async (request, response) => {
  response.json({ subscription: await getSubscriptionSummary(request.user.id) })
})

router.post('/subscriptions/requests', authenticate, [
  body('planCode').isString().trim().isLength({ min: 1, max: 60 }),
  body('organizationName').optional().isString().trim().isLength({ min: 2, max: 160 }),
], validateRequest, async (request, response) => {
  const plan = await knex('subscription_plans').where({ code: request.body.planCode, active: true }).first()
  if (!plan) throw new HttpError(404, 'That subscription plan is not available.')
  if (!plan.available_for_signup) throw new HttpError(409, 'This university or recruiter subscription is coming soon.')

  const eligibleRoles = plan.audience === 'individual' ? ['student', 'applicant', 'user'] : [plan.audience]
  if (!eligibleRoles.includes(request.user.role)) throw new HttpError(403, 'This plan is not available for your account role.')
  if (plan.audience !== 'individual' && !request.body.organizationName?.trim()) throw new HttpError(400, 'Add your organization name to request this plan.')

  if (plan.audience === 'individual') {
    const result = await knex.transaction(async (transaction) => {
      const now = new Date()
      const existing = await transaction('subscriptions').where({ user_id: request.user.id }).first()
      const activeEnd = existing?.current_period_end ? new Date(existing.current_period_end) : null
      if (existing && ['active', 'trialing'].includes(existing.status) && activeEnd && activeEnd > now) {
        return { alreadyActive: true, subscription: existing, request: null }
      }

      await transaction('subscription_requests').where({ user_id: request.user.id, status: 'pending' }).update({
        status: 'rejected',
        review_notes: 'Superseded by prototype activation.',
        reviewed_at: now,
      })

      const periodDays = plan.billing_interval === 'monthly' ? 30 : 365
      const periodEnd = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000)
      const subscriptionData = {
        user_id: request.user.id,
        organization_id: null,
        plan_code: plan.code,
        tier: 'applicant',
        status: 'active',
        current_period_start: now,
        current_period_end: periodEnd,
        canceled_at: null,
        is_prototype: true,
        updated_at: transaction.fn.now(),
      }
      let subscription
      if (existing) {
        [subscription] = await transaction('subscriptions').where({ id: existing.id }).update(subscriptionData).returning(['id', 'plan_code', 'status', 'current_period_start', 'current_period_end', 'is_prototype'])
      } else {
        [subscription] = await transaction('subscriptions').insert(subscriptionData).returning(['id', 'plan_code', 'status', 'current_period_start', 'current_period_end', 'is_prototype'])
      }

      const [subscriptionRequest] = await transaction('subscription_requests').insert({
        user_id: request.user.id,
        plan_code: plan.code,
        status: 'approved',
        review_notes: `Prototype subscription activated. Access expires ${periodEnd.toISOString()}.`,
        reviewed_at: now,
      }).returning(['id', 'plan_code', 'status', 'requested_at'])
      await recordAudit(transaction, request.user.id, 'subscription.prototype_activated', { subscriptionId: subscription.id, planCode: plan.code, expiresAt: periodEnd.toISOString() })
      return { alreadyActive: false, subscription, request: subscriptionRequest }
    })

    if (result.alreadyActive) {
      return response.json({ request: null, subscription: { planCode: result.subscription.plan_code, status: result.subscription.status, currentPeriodEnd: result.subscription.current_period_end, isPrototype: result.subscription.is_prototype, alreadyActive: true } })
    }
    return response.status(201).json({
      request: { id: result.request.id, planCode: result.request.plan_code, status: result.request.status, requestedAt: result.request.requested_at },
      subscription: { planCode: result.subscription.plan_code, status: result.subscription.status, currentPeriodStart: result.subscription.current_period_start, currentPeriodEnd: result.subscription.current_period_end, isPrototype: result.subscription.is_prototype },
    })
  }

  const pendingRequest = await knex('subscription_requests').where({ user_id: request.user.id, status: 'pending' }).first()
  if (pendingRequest) throw new HttpError(409, 'You already have a subscription request awaiting review.')

  const [created] = await knex('subscription_requests').insert({
    user_id: request.user.id,
    plan_code: plan.code,
    organization_name: plan.audience === 'individual' ? '' : request.body.organizationName.trim(),
  }).returning(['id', 'plan_code', 'status', 'requested_at'])
  await recordAudit(knex, request.user.id, 'subscription.requested', { requestId: created.id, planCode: plan.code })
  response.status(202).json({ request: { id: created.id, planCode: created.plan_code, status: created.status, requestedAt: created.requested_at } })
})

export default router