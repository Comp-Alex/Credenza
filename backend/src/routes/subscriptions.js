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

  const eligibleRoles = plan.audience === 'individual' ? ['student', 'applicant', 'user'] : [plan.audience]
  if (!eligibleRoles.includes(request.user.role)) throw new HttpError(403, 'This plan is not available for your account role.')
  if (plan.audience !== 'individual' && !request.body.organizationName?.trim()) throw new HttpError(400, 'Add your organization name to request this plan.')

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