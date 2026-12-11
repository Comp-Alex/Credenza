export async function up(knex) {
  await knex.schema.createTable('subscriptions', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'))
    table.uuid('user_id').notNullable().unique().references('id').inTable('users').onDelete('CASCADE')
    table.string('tier', 20).notNullable().defaultTo('freemium')
    table.string('status', 20).notNullable().defaultTo('inactive')
    table.string('stripe_customer_id', 255).nullable()
    table.string('stripe_subscription_id', 255).nullable()
    table.timestamp('current_period_start', { useTz: true }).nullable()
    table.timestamp('current_period_end', { useTz: true }).nullable()
    table.timestamp('canceled_at', { useTz: true }).nullable()
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now())
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now())
    table.check("tier IN ('freemium', 'applicant', 'university', 'recruiter')", [], 'subscriptions_tier_check')
    table.check("status IN ('inactive', 'trialing', 'active', 'past_due', 'canceled', 'incomplete')", [], 'subscriptions_status_check')
  })
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('subscriptions')
}
