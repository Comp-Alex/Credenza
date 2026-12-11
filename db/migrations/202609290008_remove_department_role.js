export async function up(knex) {
  await knex('users').where({ role: 'department' }).update({ role: 'university', updated_at: knex.fn.now() })
  await knex.raw("ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check")
  await knex.raw("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('user', 'student', 'applicant', 'mentor', 'university', 'recruiter', 'admin'))")
}

export async function down(knex) {
  await knex.raw("ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check")
  await knex.raw("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('user', 'student', 'applicant', 'mentor', 'department', 'university', 'recruiter', 'admin'))")
}
