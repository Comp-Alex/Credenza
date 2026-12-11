export async function up(knex) {
  await knex.schema.alterTable('users', (table) => {
    table.boolean('active').notNullable().defaultTo(true)
    table.timestamp('archived_at', { useTz: true }).nullable()
  })
}

export async function down(knex) {
  await knex.schema.alterTable('users', (table) => {
    table.dropColumn('archived_at')
    table.dropColumn('active')
  })
}
