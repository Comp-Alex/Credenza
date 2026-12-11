export async function up(knex) {
  await knex('subscription_plans')
    .where({ audience: 'university' })
    .update({ available_for_signup: true })
}

export async function down(knex) {
  await knex('subscription_plans')
    .where({ audience: 'university' })
    .update({ available_for_signup: false })
}