export async function up(knex) {
  await knex.schema.alterTable('subscription_plans', (table) => {
    table.boolean('available_for_signup').notNullable().defaultTo(true)
  })

  await knex('subscription_plans')
    .whereIn('audience', ['university', 'recruiter'])
    .update({ available_for_signup: false })
}

export async function down(knex) {
  await knex.schema.alterTable('subscription_plans', (table) => {
    table.dropColumn('available_for_signup')
  })
}