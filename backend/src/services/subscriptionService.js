import { knex } from '../db/knex.js'

const activeStatuses = ['active', 'trialing']

function activeForCurrentPeriod(query) {
  return query.whereIn('subscriptions.status', activeStatuses)
    .andWhere((builder) => builder.whereNull('subscriptions.current_period_end').orWhere('subscriptions.current_period_end', '>', knex.fn.now()))
}

export async function listSubscriptionPlans(database = knex) {
  const plans = await database('subscription_plans').select('code', 'audience', 'name', 'billing_interval as billingInterval', 'amount_minor as amountMinor', 'currency', 'features', 'available_for_signup as availableForSignup').where({ active: true }).orderBy('audience').orderBy('amount_minor')
  return plans
}

export async function getVerificationAccess(userId, database = knex) {
  const individual = await activeForCurrentPeriod(database('subscriptions')
    .join('subscription_plans', 'subscription_plans.code', 'subscriptions.plan_code')
    .select('subscriptions.plan_code as planCode')
    .where('subscriptions.user_id', userId)
    .where('subscription_plans.audience', 'individual'))
    .first()

  if (individual) return { allowed: true, channel: 'admin', organizationId: null, planCode: individual.planCode }

  const sponsored = await activeForCurrentPeriod(database('organization_memberships')
    .join('organizations', 'organizations.id', 'organization_memberships.organization_id')
    .join('subscriptions', 'subscriptions.organization_id', 'organizations.id')
    .join('subscription_plans', 'subscription_plans.code', 'subscriptions.plan_code')
    .select('organizations.id as organizationId', 'subscriptions.plan_code as planCode')
    .where('organization_memberships.user_id', userId)
    .where('organization_memberships.member_role', 'student')
    .where('organization_memberships.status', 'active')
    .where('organizations.type', 'university')
    .where('organizations.active', true)
    .where('subscription_plans.audience', 'university'))
    .first()

  if (sponsored) return { allowed: true, channel: 'university', organizationId: sponsored.organizationId, planCode: sponsored.planCode }
  return { allowed: false, channel: null, organizationId: null, planCode: null }
}

export async function getRecruiterAccess(userId, database = knex) {
  const organizationSubscription = await activeForCurrentPeriod(database('organization_memberships')
    .join('organizations', 'organizations.id', 'organization_memberships.organization_id')
    .join('subscriptions', 'subscriptions.organization_id', 'organizations.id')
    .join('subscription_plans', 'subscription_plans.code', 'subscriptions.plan_code')
    .select('organizations.id as organizationId', 'organizations.name as organizationName', 'subscriptions.plan_code as planCode')
    .where('organization_memberships.user_id', userId)
    .whereIn('organization_memberships.member_role', ['owner', 'recruiter'])
    .where('organization_memberships.status', 'active')
    .where('organizations.type', 'recruiter')
    .where('organizations.active', true)
    .where('subscription_plans.audience', 'recruiter'))
    .first()

  if (organizationSubscription) return { allowed: true, ...organizationSubscription }

  const legacySubscription = await activeForCurrentPeriod(database('subscriptions')
    .join('subscription_plans', 'subscription_plans.code', 'subscriptions.plan_code')
    .select('subscriptions.plan_code as planCode')
    .where('subscriptions.user_id', userId)
    .where('subscription_plans.audience', 'recruiter'))
    .first()

  return legacySubscription ? { allowed: true, organizationId: null, organizationName: null, planCode: legacySubscription.planCode } : { allowed: false, organizationId: null, organizationName: null, planCode: null }
}

export async function getSubscriptionSummary(userId, database = knex) {
  const [individual, memberships, verification, recruiter, latestRequest] = await Promise.all([
    database('subscriptions')
      .leftJoin('subscription_plans', 'subscription_plans.code', 'subscriptions.plan_code')
      .select('subscriptions.plan_code as planCode', 'subscriptions.tier', 'subscriptions.status', 'subscriptions.is_prototype as isPrototype', 'subscriptions.current_period_start as currentPeriodStart', 'subscriptions.current_period_end as currentPeriodEnd', 'subscription_plans.audience', 'subscription_plans.name', 'subscription_plans.billing_interval as billingInterval', 'subscription_plans.amount_minor as amountMinor', 'subscription_plans.currency')
      .where('subscriptions.user_id', userId).first(),
    database('organization_memberships')
      .join('organizations', 'organizations.id', 'organization_memberships.organization_id')
      .leftJoin('subscriptions', 'subscriptions.organization_id', 'organizations.id')
      .leftJoin('subscription_plans', 'subscription_plans.code', 'subscriptions.plan_code')
      .select('organizations.id as organizationId', 'organizations.name as organizationName', 'organizations.type', 'organization_memberships.member_role as memberRole', 'organization_memberships.status as membershipStatus', 'subscriptions.status as subscriptionStatus', 'subscriptions.current_period_end as currentPeriodEnd', 'subscriptions.plan_code as planCode', 'subscription_plans.name as planName')
      .where('organization_memberships.user_id', userId),
    getVerificationAccess(userId, database),
    getRecruiterAccess(userId, database),
    database('subscription_requests').select('plan_code as planCode', 'status', 'requested_at as requestedAt').where({ user_id: userId }).orderBy('requested_at', 'desc').first(),
  ])

  const activeIndividual = individual && activeStatuses.includes(individual.status) && (!individual.currentPeriodEnd || new Date(individual.currentPeriodEnd) > new Date())
  const activeMemberships = memberships.filter((membership) => membership.membershipStatus === 'active' && membership.subscriptionStatus && activeStatuses.includes(membership.subscriptionStatus) && (!membership.currentPeriodEnd || new Date(membership.currentPeriodEnd) > new Date()))
  const partner = activeMemberships.find((membership) => membership.type === 'university' && membership.memberRole === 'student')

  return {
    portfolio: { plan: 'free-portfolio', status: 'active' },
    individual: activeIndividual ? { planCode: individual.planCode, name: individual.name, status: individual.status, isPrototype: individual.isPrototype, currentPeriodStart: individual.currentPeriodStart, currentPeriodEnd: individual.currentPeriodEnd, billingInterval: individual.billingInterval, amountMinor: individual.amountMinor, currency: individual.currency } : null,
    latestRequest: latestRequest || null,
    organizations: memberships.map((membership) => ({ organizationId: membership.organizationId, organizationName: membership.organizationName, type: membership.type, memberRole: membership.memberRole, planCode: membership.planCode, planName: membership.planName, subscriptionStatus: membership.subscriptionStatus })),
    verification: { enabled: verification.allowed, reviewChannel: verification.channel, sponsoredBy: partner ? partner.organizationName : null, planCode: verification.planCode },
    recruiter: recruiter,
  }
}