import bcrypt from 'bcrypt'
import { env } from '../config/env.js'
import { knex } from '../db/knex.js'

if (env.nodeEnv === 'production') {
  throw new Error('Test accounts cannot be seeded in production.')
}

export const TEST_PASSWORD = 'CredenzaTest123!'

const testAccounts = [
  { email: 'student@test.credenza.local', displayName: 'Test Student', role: 'student' },
  { email: 'applicant@test.credenza.local', displayName: 'Test Applicant', role: 'applicant' },
  { email: 'mentor@test.credenza.local', displayName: 'Test Mentor', role: 'mentor' },
  { email: 'department@test.credenza.local', displayName: 'Test Department', role: 'department' },
  { email: 'university@test.credenza.local', displayName: 'Test University', role: 'university' },
  { email: 'recruiter@test.credenza.local', displayName: 'Test Recruiter', role: 'recruiter' },
  { email: 'admin@test.credenza.local', displayName: 'Test Admin', role: 'admin' },
]

const passwordHash = await bcrypt.hash(TEST_PASSWORD, 12)
const canvasTemplate = await knex('templates').where({ name: 'Canvas', active: true }).first()

await knex.transaction(async (transaction) => {
  for (const account of testAccounts) {
    let user = await transaction('users').whereRaw('lower(email) = ?', [account.email]).first()

    if (user) {
      ;[user] = await transaction('users').where({ id: user.id }).update({
        password_hash: passwordHash,
        role: account.role,
        display_name: account.displayName,
        updated_at: transaction.fn.now(),
      }).returning(['id', 'email', 'role', 'display_name'])
    } else {
      ;[user] = await transaction('users').insert({
        email: account.email,
        password_hash: passwordHash,
        role: account.role,
        display_name: account.displayName,
      }).returning(['id', 'email', 'role', 'display_name'])
    }

    if (canvasTemplate) {
      await transaction('user_templates').insert({
        user_id: user.id,
        template_id: canvasTemplate.id,
      }).onConflict('user_id').merge({
        template_id: canvasTemplate.id,
        updated_at: transaction.fn.now(),
      })
    }
  }
})

await knex.destroy()
console.log(`Seeded ${testAccounts.length} test accounts. Password: ${TEST_PASSWORD}`)
