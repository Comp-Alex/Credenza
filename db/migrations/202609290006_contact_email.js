export async function up(knex) {
  await knex.schema.alterTable('users', (table) => {
    table.string('contact_email', 254).notNullable().defaultTo('')
  })
}

export async function down(knex) {
  await knex.schema.alterTable('users', (table) => {
    table.dropColumn('contact_email')
  })
}
