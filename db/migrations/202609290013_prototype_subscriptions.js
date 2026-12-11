export async function up(knex) {
  await knex.schema.alterTable('subscriptions', (table) => {
    table.boolean('is_prototype').notNullable().defaultTo(false)
    table.index(['is_prototype', 'user_id'])
  })
}

export async function down(knex) {
  await knex.schema.alterTable('subscriptions', (table) => {
    table.dropIndex(['is_prototype', 'user_id'])
    table.dropColumn('is_prototype')
  })
}