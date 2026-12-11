import { Router } from 'express'
import { body, param } from 'express-validator'
import { authenticate } from '../middleware/auth.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { knex } from '../db/knex.js'
import { HttpError } from '../utils/HttpError.js'
import { getVerificationAccess } from '../services/subscriptionService.js'
import { recordAudit } from '../utils/audit.js'

const router = Router()
const serializeCertification = (certification) => ({
  id: certification.id,
  title: certification.title,
  issuer: certification.issuer,
  issuedOn: certification.issued_on,
  expiresOn: certification.expires_on,
  credentialUrl: certification.credential_url,
  evidenceData: certification.evidence_data,
  evidenceName: certification.evidence_name,
  verificationStatus: certification.verification_status,
  createdAt: certification.created_at,
})
const certificationParam = param('id').isUUID().withMessage('A valid certification ID is required.')
const httpUrl = (value) => {
  if (!value) return true
  try {
    return ['https:', 'http:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}
const evidenceData = (value) => !value || /^data:(application\/pdf|image\/(jpeg|png|webp));base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
const certificationFields = [
  body('title').isString().trim().isLength({ min: 2, max: 120 }),
  body('issuer').isString().trim().isLength({ min: 2, max: 120 }),
  body('issuedOn').optional({ nullable: true, checkFalsy: true }).isISO8601().toDate(),
  body('expiresOn').optional({ nullable: true, checkFalsy: true }).isISO8601().toDate(),
  body('credentialUrl').optional().isString().trim().isLength({ max: 500 }).bail().custom(httpUrl),
  body('evidenceData').optional({ nullable: true }).isString().isLength({ max: 900_000 }).bail().custom(evidenceData).withMessage('Upload a PDF, JPG, PNG, or WebP file under 700 KB.'),
  body('evidenceName').optional().isString().trim().isLength({ max: 160 }),
]

router.get('/verification/history', authenticate, async (request, response) => {
  const history = await knex('verification_requests')
    .leftJoin('projects', 'projects.id', 'verification_requests.project_id')
    .leftJoin('certifications', 'certifications.id', 'verification_requests.certification_id')
    .leftJoin('users as reviewers', 'reviewers.id', 'verification_requests.reviewer_user_id')
    .select('verification_requests.id', 'verification_requests.status', 'verification_requests.review_channel as reviewChannel', 'verification_requests.review_notes as reviewNotes', 'verification_requests.requested_at as requestedAt', 'verification_requests.reviewed_at as reviewedAt', 'reviewers.display_name as reviewerName', 'projects.title as projectTitle', 'certifications.title as certificationTitle')
    .where('verification_requests.user_id', request.user.id)
    .orderBy('verification_requests.requested_at', 'desc')
  response.json({ history })
})

router.get('/certifications', authenticate, async (request, response) => {
  const certifications = await knex('certifications').select('id', 'title', 'issuer', 'issued_on as issuedOn', 'expires_on as expiresOn', 'credential_url as credentialUrl', 'evidence_data as evidenceData', 'evidence_name as evidenceName', 'verification_status as verificationStatus', 'created_at as createdAt').where({ user_id: request.user.id }).orderBy('created_at', 'desc')
  response.json({ certifications })
})

router.post('/certifications', authenticate, certificationFields, validateRequest, async (request, response) => {
  if (!request.body.credentialUrl && !request.body.evidenceData) throw new HttpError(400, 'Add a credential link or upload its evidence.')
  const [certification] = await knex('certifications').insert({
    user_id: request.user.id,
    title: request.body.title,
    issuer: request.body.issuer,
    issued_on: request.body.issuedOn || null,
    expires_on: request.body.expiresOn || null,
    credential_url: request.body.credentialUrl || '',
    evidence_data: request.body.evidenceData || null,
    evidence_name: request.body.evidenceName || '',
  }).returning(['id', 'title', 'issuer', 'issued_on', 'expires_on', 'credential_url', 'evidence_data', 'evidence_name', 'verification_status', 'created_at'])
  await recordAudit(knex, request.user.id, 'certification.created', { certificationId: certification.id })
  response.status(201).json({ certification: serializeCertification(certification) })
})

router.put('/certifications/:id', authenticate, [certificationParam, ...certificationFields], validateRequest, async (request, response) => {
  const existing = await knex('certifications').where({ id: request.params.id, user_id: request.user.id }).first()
  if (!existing) throw new HttpError(404, 'That certification does not exist.')
  if (existing.verification_status !== 'draft') throw new HttpError(409, 'Submitted certifications cannot be changed. Add a new certification instead.')
  if (!request.body.credentialUrl && !request.body.evidenceData) throw new HttpError(400, 'Add a credential link or upload its evidence.')
  const [certification] = await knex('certifications').where({ id: existing.id }).update({
    title: request.body.title,
    issuer: request.body.issuer,
    issued_on: request.body.issuedOn || null,
    expires_on: request.body.expiresOn || null,
    credential_url: request.body.credentialUrl || '',
    evidence_data: request.body.evidenceData || null,
    evidence_name: request.body.evidenceName || '',
    updated_at: knex.fn.now(),
  }).returning(['id', 'title', 'issuer', 'issued_on', 'expires_on', 'credential_url', 'evidence_data', 'evidence_name', 'verification_status', 'created_at'])
  response.json({ certification: serializeCertification(certification) })
})

router.delete('/certifications/:id', authenticate, [certificationParam], validateRequest, async (request, response) => {
  const certification = await knex('certifications').where({ id: request.params.id, user_id: request.user.id }).first()
  if (!certification) throw new HttpError(404, 'That certification does not exist.')
  if (certification.verification_status !== 'draft') throw new HttpError(409, 'Submitted certifications cannot be deleted.')
  await knex('certifications').where({ id: certification.id }).del()
  response.status(204).end()
})

router.post('/certifications/:id/verification', authenticate, [certificationParam], validateRequest, async (request, response) => {
  const certification = await knex('certifications').where({ id: request.params.id, user_id: request.user.id }).first()
  if (!certification) throw new HttpError(404, 'That certification does not exist.')
  if (certification.verification_status === 'admin_verified' || certification.verification_status === 'institution_verified') {
    return response.json({ certification: { id: certification.id, verificationStatus: certification.verification_status } })
  }
  const access = await getVerificationAccess(request.user.id)
  if (!access.allowed) throw new HttpError(403, 'Verification is available with Credenza Verified or through a subscribed university.')
  const pendingRequest = await knex('verification_requests').where({ certification_id: certification.id, status: 'pending' }).first()
  if (pendingRequest) return response.status(202).json({ certification: { id: certification.id, verificationStatus: 'pending' } })

  await knex.transaction(async (transaction) => {
    await transaction('certifications').where({ id: certification.id }).update({ verification_status: 'pending', updated_at: transaction.fn.now() })
    await transaction('verification_requests').insert({ user_id: request.user.id, certification_id: certification.id, project_id: null, organization_id: access.organizationId, review_channel: access.channel, status: 'pending' })
  })
  await recordAudit(knex, request.user.id, 'certification.verification_requested', { certificationId: certification.id, reviewChannel: access.channel })
  response.status(202).json({ certification: { id: certification.id, verificationStatus: 'pending' } })
})

export default router