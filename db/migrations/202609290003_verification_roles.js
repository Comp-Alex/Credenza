export async function up(knex) {
  await knex.raw("ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check")
  await knex.raw("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('user', 'student', 'mentor', 'department', 'university', 'recruiter', 'admin'))")

  await knex.schema.alterTable('verification_requests', (table) => {
    table.uuid('reviewer_user_id').nullable().references('id').inTable('users').onDelete('SET NULL')
  })

  await knex.schema.createTable('saved_candidates', (table) => {
    table.uuid('recruiter_user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
    table.uuid('candidate_user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
    table.timestamp('saved_at', { useTz: true }).notNullable().defaultTo(knex.fn.now())
    table.primary(['recruiter_user_id', 'candidate_user_id'])
  })
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('saved_candidates')
  await knex.schema.alterTable('verification_requests', (table) => {
    table.dropColumn('reviewer_user_id')
  })
  await knex.raw("ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check")
  await knex.raw("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('user', 'admin'))")
}
