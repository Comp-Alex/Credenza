import { Router } from 'express'
import { body, query } from 'express-validator'
import { authenticate, requireRole } from '../middleware/auth.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { knex } from '../db/knex.js'
import { HttpError } from '../utils/HttpError.js'
import { recordAudit } from '../utils/audit.js'

const router = Router()

router.get('/university/verification-requests', authenticate, requireRole('mentor', 'department', 'university', 'admin'), async (_request, response) => {
  const requests = await knex('verification_requests')
    .join('users', 'users.id', 'verification_requests.user_id')
    .join('projects', 'projects.id', 'verification_requests.project_id')
    .select(
      'verification_requests.id',
      'verification_requests.status',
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
    )
    .whereIn('verification_requests.status', ['pending'])
    .orderBy('verification_requests.requested_at', 'asc')
  response.json({ requests })
})

router.post('/university/verification-requests/:id/review', authenticate, requireRole('mentor', 'department', 'university', 'admin'), [
  body('decision').isIn(['approved', 'rejected']).withMessage('Choose approved or rejected.'),
  body('notes').optional().isString().trim().isLength({ max: 1000 }),
], validateRequest, async (request, response) => {
  const decision = request.body.decision
  const existing = await knex('verification_requests').where({ id: request.params.id, status: 'pending' }).first()
  if (!existing) throw new HttpError(404, 'That verification request is no longer pending.')

  await knex.transaction(async (transaction) => {
    await transaction('verification_requests').where({ id: existing.id }).update({
      status: decision,
      review_notes: request.body.notes?.trim() || '',
      reviewer_user_id: request.user.id,
      reviewed_at: transaction.fn.now(),
    })
    await transaction('projects').where({ id: existing.project_id }).update({
      verification_status: decision === 'approved' ? (request.user.role === 'university' || request.user.role === 'admin' ? 'institution_verified' : 'mentor_verified') : 'draft',
      updated_at: transaction.fn.now(),
    })
  })
  await recordAudit(knex, request.user.id, `verification.${decision}`, { requestId: existing.id, projectId: existing.project_id })
  response.json({ request: { id: existing.id, status: decision } })
})

router.get('/recruiters/candidates', authenticate, requireRole('recruiter', 'admin'), [
  query('q').optional().isString().trim().isLength({ max: 120 }),
  query('location').optional().isString().trim().isLength({ max: 100 }),
  query('verified').optional().isIn(['true', 'false']),
], validateRequest, async (request, response) => {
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
  if (request.query.verified === 'true') candidates = candidates.havingRaw("bool_or(projects.verification_status IN ('mentor_verified', 'institution_verified'))")

  const rows = await candidates.orderBy('users.display_name').limit(100)
  const userIds = rows.map((row) => row.id)
  const [projects, skills, saved] = await Promise.all([
    userIds.length ? knex('projects').select('id', 'user_id as userId', 'title', 'description', 'github_link as githubUrl', 'verification_status as verificationStatus').whereIn('user_id', userIds).orderBy('position') : [],
    userIds.length ? knex('skills').select('user_id as userId', 'skill_name as name', 'proficiency as level').whereIn('user_id', userIds).orderBy('position') : [],
    knex('saved_candidates').select('candidate_user_id as candidateUserId').where({ recruiter_user_id: request.user.id }).whereIn('candidate_user_id', userIds),
  ])
  const savedIds = new Set(saved.map((row) => row.candidateUserId))
  response.json({ candidates: rows.map((candidate) => ({ ...candidate, saved: savedIds.has(candidate.id), projects: projects.filter((project) => project.userId === candidate.id), skills: skills.filter((skill) => skill.userId === candidate.id) })) })
})

router.post('/recruiters/candidates/:id/save', authenticate, requireRole('recruiter', 'admin'), async (request, response) => {
  const candidate = await knex('users').where({ id: request.params.id }).whereIn('role', ['user', 'student', 'applicant']).first()
  if (!candidate) throw new HttpError(404, 'That candidate is not available.')
  await knex('saved_candidates').insert({ recruiter_user_id: request.user.id, candidate_user_id: candidate.id }).onConflict(['recruiter_user_id', 'candidate_user_id']).ignore()
  await recordAudit(knex, request.user.id, 'candidate.saved', { candidateId: candidate.id })
  response.status(201).json({ saved: true })
})

export default router
