import { Router } from 'express'
import { body, param, query } from 'express-validator'
import { authenticate, requireRole } from '../middleware/auth.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { knex } from '../db/knex.js'
import { HttpError } from '../utils/HttpError.js'
import { recordAudit } from '../utils/audit.js'
import { getRecruiterAccess } from '../services/subscriptionService.js'

const router = Router()

async function activeUniversityOrganizations(userId) {
  return knex('organization_memberships')
    .join('organizations', 'organizations.id', 'organization_memberships.organization_id')
    .join('subscriptions', 'subscriptions.organization_id', 'organizations.id')
    .join('subscription_plans', 'subscription_plans.code', 'subscriptions.plan_code')
    .where('organization_memberships.user_id', userId)
    .whereIn('organization_memberships.member_role', ['owner', 'reviewer'])
    .where('organization_memberships.status', 'active')
    .where('organizations.type', 'university')
    .where('organizations.active', true)
    .where('subscription_plans.audience', 'university')
    .whereIn('subscriptions.status', ['active', 'trialing'])
    .andWhere((builder) => builder.whereNull('subscriptions.current_period_end').orWhere('subscriptions.current_period_end', '>', knex.fn.now()))
    .pluck('organizations.id')
}

async function requireRecruiterPlan(user) {
  if (user.role !== 'admin' && !(await getRecruiterAccess(user.id)).allowed) {
    throw new HttpError(403, 'Recruiter search requires an active recruiter subscription.')
  }
}

router.get('/university/students', authenticate, requireRole('mentor', 'university'), async (request, response) => {
  const organizationIds = await activeUniversityOrganizations(request.user.id)
  if (organizationIds.length === 0) throw new HttpError(403, 'An active university subscription and reviewer membership are required.')
  const students = await knex('organization_memberships')
    .join('organizations', 'organizations.id', 'organization_memberships.organization_id')
    .join('users', 'users.id', 'organization_memberships.user_id')
    .select('users.id', 'users.display_name as displayName', 'users.email', 'organizations.id as organizationId', 'organizations.name as organizationName')
    .whereIn('organization_memberships.organization_id', organizationIds)
    .where('organization_memberships.member_role', 'student')
    .where('organization_memberships.status', 'active')
    .orderBy('users.display_name')
  response.json({ students })
})

router.post('/university/students', authenticate, requireRole('mentor', 'university'), [
  body('email').isEmail().normalizeEmail().withMessage("Enter the student's account email."),
  body('organizationId').optional().isUUID().withMessage('Choose a valid university organization.'),
], validateRequest, async (request, response) => {
  const organizationIds = await activeUniversityOrganizations(request.user.id)
  if (organizationIds.length === 0) throw new HttpError(403, 'An active university subscription and reviewer membership are required.')
  if (!request.body.organizationId && organizationIds.length > 1) throw new HttpError(400, 'Choose which university organization to enroll the student under.')
  const organizationId = request.body.organizationId || organizationIds[0]
  if (!organizationIds.includes(organizationId)) throw new HttpError(403, 'You cannot enroll students in that organization.')
  const student = await knex('users').select('id', 'display_name', 'email').whereRaw('lower(email) = ?', [request.body.email.toLowerCase()]).where({ role: 'student', active: true }).first()
  if (!student) throw new HttpError(404, 'No active student account matches that email.')
  await knex('organization_memberships').insert({ organization_id: organizationId, user_id: student.id, member_role: 'student', status: 'active' }).onConflict(['organization_id', 'user_id']).merge({ member_role: 'student', status: 'active' })
  await recordAudit(knex, request.user.id, 'university.student_enrolled', { organizationId, studentId: student.id })
  response.status(201).json({ student: { id: student.id, displayName: student.display_name, email: student.email, organizationId } })
})

router.get('/university/reviewers', authenticate, requireRole('mentor', 'university'), async (request, response) => {
  const organizationIds = await activeUniversityOrganizations(request.user.id)
  if (organizationIds.length === 0) throw new HttpError(403, 'An active university subscription and reviewer membership are required.')
  const reviewers = await knex('organization_memberships').join('users', 'users.id', 'organization_memberships.user_id')
    .select('users.id', 'users.display_name as displayName', 'users.email', 'organization_memberships.organization_id as organizationId')
    .whereIn('organization_memberships.organization_id', organizationIds).where('organization_memberships.member_role', 'reviewer').where('organization_memberships.status', 'active')
    .orderBy('users.display_name')
  response.json({ reviewers })
})

router.post('/university/reviewers', authenticate, requireRole('mentor', 'university'), [
  body('email').isEmail().normalizeEmail().withMessage("Enter the reviewer's account email."),
  body('organizationId').optional().isUUID().withMessage('Choose a valid university organization.'),
], validateRequest, async (request, response) => {
  const organizationIds = await activeUniversityOrganizations(request.user.id)
  if (organizationIds.length === 0) throw new HttpError(403, 'An active university subscription and reviewer membership are required.')
  if (!request.body.organizationId && organizationIds.length > 1) throw new HttpError(400, 'Choose which university organization to add the reviewer to.')
  const organizationId = request.body.organizationId || organizationIds[0]
  if (!organizationIds.includes(organizationId)) throw new HttpError(403, 'You cannot add reviewers to that organization.')
  const reviewer = await knex('users').select('id', 'display_name', 'email').whereRaw('lower(email) = ?', [request.body.email.toLowerCase()]).whereIn('role', ['mentor', 'university']).where({ active: true }).first()
  if (!reviewer) throw new HttpError(404, 'No active university or mentor account matches that email.')
  await knex('organization_memberships').insert({ organization_id: organizationId, user_id: reviewer.id, member_role: 'reviewer', status: 'active' }).onConflict(['organization_id', 'user_id']).merge({ member_role: 'reviewer', status: 'active' })
  await recordAudit(knex, request.user.id, 'university.reviewer_added', { organizationId, reviewerId: reviewer.id })
  response.status(201).json({ reviewer: { id: reviewer.id, displayName: reviewer.display_name, email: reviewer.email, organizationId } })
})

router.get('/university/analytics', authenticate, requireRole('mentor', 'university'), async (request, response) => {
  const organizationIds = await activeUniversityOrganizations(request.user.id)
  if (organizationIds.length === 0) throw new HttpError(403, 'An active university subscription and reviewer membership are required.')
  const studentMembership = knex('organization_memberships').whereIn('organization_id', organizationIds).where({ member_role: 'student', status: 'active' })
  const [students, pending, verifiedProjects, verifiedCertifications, verifiedStudents] = await Promise.all([
    studentMembership.clone().countDistinct({ count: 'user_id' }).first(),
    knex('verification_requests').whereIn('organization_id', organizationIds).where({ review_channel: 'university', status: 'pending' }).count('* as count').first(),
    knex('projects').join('organization_memberships', 'organization_memberships.user_id', 'projects.user_id').whereIn('organization_memberships.organization_id', organizationIds).where({ 'organization_memberships.member_role': 'student', 'organization_memberships.status': 'active' }).whereIn('projects.verification_status', ['institution_verified']).countDistinct({ count: 'projects.id' }).first(),
    knex('certifications').join('organization_memberships', 'organization_memberships.user_id', 'certifications.user_id').whereIn('organization_memberships.organization_id', organizationIds).where({ 'organization_memberships.member_role': 'student', 'organization_memberships.status': 'active' }).whereIn('certifications.verification_status', ['institution_verified']).countDistinct({ count: 'certifications.id' }).first(),
    studentMembership.clone().whereExists((queryBuilder) => queryBuilder.select(knex.raw('1')).from('projects').whereRaw('projects.user_id = organization_memberships.user_id').whereIn('projects.verification_status', ['institution_verified']).union((unionBuilder) => unionBuilder.select(knex.raw('1')).from('certifications').whereRaw('certifications.user_id = organization_memberships.user_id').whereIn('certifications.verification_status', ['institution_verified']))).countDistinct({ count: 'user_id' }).first(),
  ])
  response.json({ analytics: { studentCount: Number(students?.count || 0), pendingReviewCount: Number(pending?.count || 0), verifiedProjectCount: Number(verifiedProjects?.count || 0), verifiedCertificationCount: Number(verifiedCertifications?.count || 0), studentsWithVerifiedEvidence: Number(verifiedStudents?.count || 0) } })
})

router.get('/university/verification-requests', authenticate, requireRole('mentor', 'university', 'admin'), async (request, response) => {
  const organizationIds = request.user.role === 'admin' ? null : await activeUniversityOrganizations(request.user.id)
  if (organizationIds && organizationIds.length === 0) throw new HttpError(403, 'An active university subscription and reviewer membership are required.')
  let requestQuery = knex('verification_requests')
    .join('users', 'users.id', 'verification_requests.user_id')
    .leftJoin('projects', 'projects.id', 'verification_requests.project_id')
    .leftJoin('certifications', 'certifications.id', 'verification_requests.certification_id')
    .select(
      'verification_requests.id',
      'verification_requests.status',
      'verification_requests.review_channel as reviewChannel',
      'verification_requests.organization_id as organizationId',
      'verification_requests.requested_at as requestedAt',
      'verification_requests.review_notes as reviewNotes',
      'users.id as studentId',
      'users.display_name as studentName',
      'projects.id as projectId',
      'projects.title as projectTitle',
      'projects.description as projectDescription',
      'projects.github_link as githubUrl',
      'projects.screenshot_url as screenshotUrl',
      'projects.verification_status as verificationStatus',
      'certifications.id as certificationId',
      'certifications.title as certificationTitle',
      'certifications.issuer as certificationIssuer',
      'certifications.credential_url as credentialUrl',
      'certifications.evidence_data as evidenceData',
      'certifications.evidence_name as evidenceName',
      'certifications.verification_status as certificationVerificationStatus',
    )
    .where('verification_requests.status', 'pending')
    .orderBy('verification_requests.requested_at', 'asc')
  if (organizationIds) requestQuery = requestQuery.where('verification_requests.review_channel', 'university').whereIn('verification_requests.organization_id', organizationIds)
  const requests = await requestQuery
  response.json({ requests })
})

router.post('/university/verification-requests/:id/review', authenticate, requireRole('mentor', 'university', 'admin'), [
  body('decision').isIn(['approved', 'rejected']).withMessage('Choose approved or rejected.'),
  body('notes').optional().isString().trim().isLength({ max: 1000 }),
], validateRequest, async (request, response) => {
  const decision = request.body.decision
  const existing = await knex('verification_requests').where({ id: request.params.id, status: 'pending' }).first()
  if (!existing) throw new HttpError(404, 'That verification request is no longer pending.')
  if (request.user.role !== 'admin') {
    const organizationIds = await activeUniversityOrganizations(request.user.id)
    if (existing.review_channel !== 'university' || !organizationIds.includes(existing.organization_id)) {
      throw new HttpError(403, 'You can only review submissions from your subscribed university.')
    }
  }

  await knex.transaction(async (transaction) => {
    await transaction('verification_requests').where({ id: existing.id }).update({
      status: decision,
      review_notes: request.body.notes?.trim() || '',
      reviewer_user_id: request.user.id,
      reviewed_at: transaction.fn.now(),
    })
    const verificationStatus = decision !== 'approved' ? 'draft' : request.user.role === 'admin' ? 'admin_verified' : request.user.role === 'mentor' ? 'mentor_verified' : 'institution_verified'
    if (existing.project_id) await transaction('projects').where({ id: existing.project_id }).update({ verification_status: verificationStatus, updated_at: transaction.fn.now() })
    if (existing.certification_id) await transaction('certifications').where({ id: existing.certification_id }).update({ verification_status: verificationStatus, updated_at: transaction.fn.now() })
  })
  await recordAudit(knex, request.user.id, `verification.${decision}`, { requestId: existing.id, projectId: existing.project_id, certificationId: existing.certification_id })
  response.json({ request: { id: existing.id, status: decision } })
})

router.get('/recruiters/candidates', authenticate, requireRole('recruiter', 'admin'), [
  query('q').optional().isString().trim().isLength({ max: 120 }),
  query('location').optional().isString().trim().isLength({ max: 100 }),
  query('verified').optional().isIn(['true', 'false']),
], validateRequest, async (request, response) => {
  await requireRecruiterPlan(request.user)
  let candidates = knex('users')
    .leftJoin('projects', 'projects.user_id', 'users.id')
    .leftJoin('skills', 'skills.user_id', 'users.id')
    .select(
      'users.id',
      'users.display_name as displayName',
      'users.headline',
      'users.location',
      'users.photo_url as photoUrl',
    )
    .whereIn('users.role', ['user', 'student', 'applicant'])
    .whereNotNull('users.display_name')
    .groupBy('users.id', 'users.display_name', 'users.headline', 'users.location', 'users.photo_url')

  if (request.query.q) {
    const term = `%${request.query.q}%`
    candidates = candidates.where((builder) => builder.whereILike('users.display_name', term).orWhereILike('users.headline', term).orWhereILike('skills.skill_name', term))
  }
  if (request.query.location) candidates = candidates.whereILike('users.location', `%${request.query.location}%`)
  if (request.query.verified === 'true') candidates = candidates.havingRaw("bool_or(projects.verification_status IN ('admin_verified', 'mentor_verified', 'institution_verified')) OR EXISTS (SELECT 1 FROM certifications WHERE certifications.user_id = users.id AND certifications.verification_status IN ('admin_verified', 'mentor_verified', 'institution_verified'))")

  const rows = await candidates.orderBy('users.display_name').limit(100)
  const userIds = rows.map((row) => row.id)
  const [projects, skills, saved, priorityAccounts] = await Promise.all([
    userIds.length ? knex('projects').select('id', 'user_id as userId', 'title', 'description', 'github_link as githubUrl', 'verification_status as verificationStatus').whereIn('user_id', userIds).orderBy('position') : [],
    userIds.length ? knex('skills').select('user_id as userId', 'skill_name as name', 'proficiency as level').whereIn('user_id', userIds).orderBy('position') : [],
    knex('saved_candidates').select('candidate_user_id as candidateUserId').where({ recruiter_user_id: request.user.id }).whereIn('candidate_user_id', userIds),
    userIds.length ? knex('subscriptions').join('subscription_plans', 'subscription_plans.code', 'subscriptions.plan_code').select('subscriptions.user_id').whereIn('subscriptions.user_id', userIds).whereIn('subscriptions.status', ['active', 'trialing']).where('subscription_plans.audience', 'individual').whereLike('subscriptions.plan_code', 'credenza-verified-%').andWhere((builder) => builder.whereNull('subscriptions.current_period_end').orWhere('subscriptions.current_period_end', '>', knex.fn.now())) : [],
  ])
  const savedIds = new Set(saved.map((row) => row.candidateUserId))
  const priorityIds = new Set(priorityAccounts.map((row) => row.user_id))
  rows.sort((a, b) => Number(priorityIds.has(b.id)) - Number(priorityIds.has(a.id)) || a.displayName.localeCompare(b.displayName))
  response.json({ candidates: rows.map((candidate) => ({ ...candidate, credenzaVerified: priorityIds.has(candidate.id), saved: savedIds.has(candidate.id), projects: projects.filter((project) => project.userId === candidate.id), skills: skills.filter((skill) => skill.userId === candidate.id) })) })
})

router.get('/recruiters/saved-candidates', authenticate, requireRole('recruiter', 'admin'), async (request, response) => {
  await requireRecruiterPlan(request.user)
  const rows = await knex('saved_candidates')
    .join('users', 'users.id', 'saved_candidates.candidate_user_id')
    .select('users.id', 'users.display_name as displayName', 'users.headline', 'users.location', 'users.photo_url as photoUrl', 'saved_candidates.saved_at as savedAt', 'saved_candidates.pipeline_stage as pipelineStage')
    .where({ recruiter_user_id: request.user.id })
    .orderBy('saved_candidates.saved_at', 'desc')
  response.json({ candidates: rows })
})

router.patch('/recruiters/candidates/:id/stage', authenticate, requireRole('recruiter', 'admin'), [
  param('id').isUUID().withMessage('A valid candidate ID is required.'),
  body('stage').isIn(['saved', 'contacted', 'interview', 'offer', 'hired', 'archived']).withMessage('Choose a valid pipeline stage.'),
], validateRequest, async (request, response) => {
  await requireRecruiterPlan(request.user)
  const updated = await knex('saved_candidates').where({ recruiter_user_id: request.user.id, candidate_user_id: request.params.id }).update({ pipeline_stage: request.body.stage }).returning(['candidate_user_id', 'pipeline_stage'])
  if (!updated.length) throw new HttpError(404, 'Save the candidate before moving them through your pipeline.')
  await recordAudit(knex, request.user.id, 'candidate.pipeline_stage_changed', { candidateId: request.params.id, stage: request.body.stage })
  response.json({ candidate: { id: updated[0].candidate_user_id, pipelineStage: updated[0].pipeline_stage } })
})

router.delete('/recruiters/candidates/:id/save', authenticate, requireRole('recruiter', 'admin'), async (request, response) => {
  await requireRecruiterPlan(request.user)
  const deleted = await knex('saved_candidates').where({ recruiter_user_id: request.user.id, candidate_user_id: request.params.id }).del()
  if (!deleted) throw new HttpError(404, 'That candidate is not in your saved list.')
  await recordAudit(knex, request.user.id, 'candidate.removed', { candidateId: request.params.id })
  response.status(204).end()
})

router.post('/recruiters/candidates/:id/save', authenticate, requireRole('recruiter', 'admin'), async (request, response) => {
  await requireRecruiterPlan(request.user)
  const candidate = await knex('users').where({ id: request.params.id }).whereIn('role', ['user', 'student', 'applicant']).first()
  if (!candidate) throw new HttpError(404, 'That candidate is not available.')
  await knex('saved_candidates').insert({ recruiter_user_id: request.user.id, candidate_user_id: candidate.id }).onConflict(['recruiter_user_id', 'candidate_user_id']).ignore()
  await recordAudit(knex, request.user.id, 'candidate.saved', { candidateId: candidate.id })
  response.status(201).json({ saved: true })
})

export default router
