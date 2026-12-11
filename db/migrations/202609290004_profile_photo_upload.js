export async function up(knex) {
  await knex.schema.alterTable('users', (table) => {
    table.text('photo_url').notNullable().alter()
  })
}

export async function down(knex) {
  await knex.schema.alterTable('users', (table) => {
    table.string('photo_url', 500).notNullable().alter()
  })
}
