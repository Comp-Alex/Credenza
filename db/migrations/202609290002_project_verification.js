export async function up(knex) {
  await knex.schema.alterTable('projects', (table) => {
    table.string('verification_status', 20).notNullable().defaultTo('draft')
    table.timestamp('verification_requested_at', { useTz: true }).nullable()
  })

  await knex.schema.createTable('verification_requests', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'))
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
    table.uuid('project_id').notNullable().references('id').inTable('projects').onDelete('CASCADE')
    table.string('status', 20).notNullable().defaultTo('pending')
    table.text('review_notes').notNullable().defaultTo('')
    table.timestamp('requested_at', { useTz: true }).notNullable().defaultTo(knex.fn.now())
    table.timestamp('reviewed_at', { useTz: true }).nullable()
    table.check("status IN ('pending', 'approved', 'rejected')", [], 'verification_requests_status_check')
    table.index(['user_id', 'status', 'requested_at'])
  })

  await knex.raw("ALTER TABLE projects ADD CONSTRAINT projects_verification_status_check CHECK (verification_status IN ('draft', 'pending', 'mentor_verified', 'institution_verified'))")
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('verification_requests')
  await knex.raw('ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_verification_status_check')
  await knex.schema.alterTable('projects', (table) => {
    table.dropColumn('verification_requested_at')
    table.dropColumn('verification_status')
  })
}
