const plans = [
  { code: 'free-portfolio', audience: 'individual', name: 'Free Portfolio', billing_interval: 'none', amount_minor: 0, features: ['Portfolio creation', 'Public portfolio URL', 'Profile, skills, projects, and certification uploads', 'Canvas and Index templates'] },
  { code: 'credenza-verified-monthly', audience: 'individual', name: 'Credenza Verified', billing_interval: 'monthly', amount_minor: 9900, features: ['Project and certification verification requests', 'Admin-reviewed verification', 'Credenza Verified badge', 'Priority recruiter visibility', 'Reviewer notes and verification history'] },
  { code: 'credenza-verified-annual', audience: 'individual', name: 'Credenza Verified', billing_interval: 'annual', amount_minor: 99900, features: ['Project and certification verification requests', 'Admin-reviewed verification', 'Credenza Verified badge', 'Priority recruiter visibility', 'Reviewer notes and verification history'] },
  { code: 'university-starter', audience: 'university', name: 'Starter', billing_interval: 'annual', amount_minor: 2500000, features: ['Institution verification dashboard', 'Student verification queue', 'University reviewer accounts', 'Verified institution badge', 'Project and certification review tools', 'Verification analytics', 'Student employability reports'] },
  { code: 'university-professional', audience: 'university', name: 'Professional', billing_interval: 'annual', amount_minor: 5000000, features: ['Institution verification dashboard', 'Student verification queue', 'University reviewer accounts', 'Verified institution badge', 'Project and certification review tools', 'Verification analytics', 'Student employability reports'] },
  { code: 'university-enterprise', audience: 'university', name: 'Enterprise', billing_interval: 'negotiable', amount_minor: null, features: ['Institution verification dashboard', 'Student verification queue', 'University reviewer accounts', 'Verified institution badge', 'Project and certification review tools', 'Verification analytics', 'Student employability reports'] },
  { code: 'recruiter-basic', audience: 'recruiter', name: 'Basic Recruiter', billing_interval: 'annual', amount_minor: 1500000, features: ['Candidate search', 'Skill and verification filters', 'Save candidates', 'Candidate comparison tools', 'Verified project visibility', 'Recruiter analytics', 'Talent pipeline management'] },
  { code: 'recruiter-professional', audience: 'recruiter', name: 'Professional Recruiter', billing_interval: 'annual', amount_minor: 3500000, features: ['Candidate search', 'Skill and verification filters', 'Save candidates', 'Candidate comparison tools', 'Verified project visibility', 'Recruiter analytics', 'Talent pipeline management'] },
  { code: 'recruiter-enterprise', audience: 'recruiter', name: 'Enterprise Recruiter', billing_interval: 'negotiable', amount_minor: null, features: ['Candidate search', 'Skill and verification filters', 'Save candidates', 'Candidate comparison tools', 'Verified project visibility', 'Recruiter analytics', 'Talent pipeline management'] },
].map((plan) => ({ ...plan, currency: 'PHP', active: true }))

export async function up(knex) {
  await knex.schema.createTable('subscription_plans', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'))
    table.string('code', 60).notNullable().unique()
    table.string('audience', 20).notNullable()
    table.string('name', 80).notNullable()
    table.string('billing_interval', 20).notNullable()
    table.integer('amount_minor').nullable()
    table.string('currency', 3).notNullable().defaultTo('PHP')
    table.jsonb('features').notNullable().defaultTo('[]')
    table.boolean('active').notNullable().defaultTo(true)
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now())
    table.check("audience IN ('individual', 'university', 'recruiter')", [], 'subscription_plans_audience_check')
    table.check("billing_interval IN ('none', 'monthly', 'annual', 'negotiable')", [], 'subscription_plans_interval_check')
    table.check('amount_minor IS NULL OR amount_minor >= 0', [], 'subscription_plans_amount_check')
  })
  await knex('subscription_plans').insert(plans.map((plan) => ({ ...plan, features: JSON.stringify(plan.features) })))

  await knex.schema.createTable('organizations', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'))
    table.string('type', 20).notNullable()
    table.string('name', 160).notNullable()
    table.uuid('created_by').nullable().references('id').inTable('users').onDelete('SET NULL')
    table.boolean('active').notNullable().defaultTo(true)
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now())
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now())
    table.check("type IN ('university', 'recruiter')", [], 'organizations_type_check')
  })

  await knex.schema.createTable('organization_memberships', (table) => {
    table.uuid('organization_id').notNullable().references('id').inTable('organizations').onDelete('CASCADE')
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
    table.string('member_role', 20).notNullable()
    table.string('status', 20).notNullable().defaultTo('active')
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now())
    table.primary(['organization_id', 'user_id'])
    table.check("member_role IN ('owner', 'reviewer', 'student', 'recruiter')", [], 'organization_memberships_role_check')
    table.check("status IN ('pending', 'active', 'removed')", [], 'organization_memberships_status_check')
    table.index(['user_id', 'status'])
  })

  await knex.schema.alterTable('subscriptions', (table) => {
    table.uuid('user_id').nullable().alter()
    table.uuid('organization_id').nullable().unique().references('id').inTable('organizations').onDelete('CASCADE')
    table.string('plan_code', 60).nullable().references('code').inTable('subscription_plans').onDelete('RESTRICT')
  })
  await knex.raw("ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_owner_check CHECK ((user_id IS NOT NULL AND organization_id IS NULL) OR (user_id IS NULL AND organization_id IS NOT NULL))")
  await knex('subscriptions').where({ tier: 'freemium' }).update({ plan_code: 'free-portfolio' })
  await knex('subscriptions').where({ tier: 'applicant' }).whereNull('plan_code').update({ plan_code: 'credenza-verified-monthly' })
  await knex('subscriptions').where({ tier: 'university' }).whereNull('plan_code').update({ plan_code: 'university-professional' })
  await knex('subscriptions').where({ tier: 'recruiter' }).whereNull('plan_code').update({ plan_code: 'recruiter-professional' })

  await knex.schema.createTable('subscription_requests', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'))
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
    table.string('plan_code', 60).notNullable().references('code').inTable('subscription_plans').onDelete('RESTRICT')
    table.string('organization_name', 160).notNullable().defaultTo('')
    table.string('status', 20).notNullable().defaultTo('pending')
    table.text('review_notes').notNullable().defaultTo('')
    table.uuid('reviewer_user_id').nullable().references('id').inTable('users').onDelete('SET NULL')
    table.timestamp('requested_at', { useTz: true }).notNullable().defaultTo(knex.fn.now())
    table.timestamp('reviewed_at', { useTz: true }).nullable()
    table.check("status IN ('pending', 'approved', 'rejected')", [], 'subscription_requests_status_check')
    table.index(['user_id', 'requested_at'])
  })
  await knex.raw("CREATE UNIQUE INDEX subscription_requests_one_pending_per_user ON subscription_requests (user_id) WHERE status = 'pending'")

  await knex.schema.alterTable('saved_candidates', (table) => {
    table.string('pipeline_stage', 20).notNullable().defaultTo('saved')
  })
  await knex.raw("ALTER TABLE saved_candidates ADD CONSTRAINT saved_candidates_pipeline_stage_check CHECK (pipeline_stage IN ('saved', 'contacted', 'interview', 'offer', 'hired', 'archived'))")

  await knex.schema.createTable('certifications', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'))
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
    table.string('title', 120).notNullable()
    table.string('issuer', 120).notNullable()
    table.date('issued_on').nullable()
    table.date('expires_on').nullable()
    table.string('credential_url', 500).notNullable().defaultTo('')
    table.text('evidence_data').nullable()
    table.string('evidence_name', 160).notNullable().defaultTo('')
    table.string('verification_status', 24).notNullable().defaultTo('draft')
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now())
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now())
    table.check("verification_status IN ('draft', 'pending', 'admin_verified', 'institution_verified')", [], 'certifications_verification_status_check')
    table.index(['user_id', 'created_at'])
  })

  await knex.raw('ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_verification_status_check')
  await knex.raw("ALTER TABLE projects ADD CONSTRAINT projects_verification_status_check CHECK (verification_status IN ('draft', 'pending', 'admin_verified', 'mentor_verified', 'institution_verified'))")

  await knex.schema.alterTable('verification_requests', (table) => {
    table.uuid('project_id').nullable().alter()
    table.uuid('certification_id').nullable().references('id').inTable('certifications').onDelete('CASCADE')
    table.uuid('organization_id').nullable().references('id').inTable('organizations').onDelete('SET NULL')
    table.string('review_channel', 20).notNullable().defaultTo('admin')
  })
  await knex.raw("ALTER TABLE verification_requests ADD CONSTRAINT verification_requests_evidence_check CHECK ((project_id IS NOT NULL AND certification_id IS NULL) OR (project_id IS NULL AND certification_id IS NOT NULL))")
  await knex.raw("ALTER TABLE verification_requests ADD CONSTRAINT verification_requests_channel_check CHECK (review_channel IN ('admin', 'university'))")
}

export async function down(knex) {
  await knex.raw('ALTER TABLE saved_candidates DROP CONSTRAINT IF EXISTS saved_candidates_pipeline_stage_check')
  await knex.schema.alterTable('saved_candidates', (table) => table.dropColumn('pipeline_stage'))
  await knex.raw('ALTER TABLE verification_requests DROP CONSTRAINT IF EXISTS verification_requests_channel_check')
  await knex.raw('ALTER TABLE verification_requests DROP CONSTRAINT IF EXISTS verification_requests_evidence_check')
  await knex.schema.alterTable('verification_requests', (table) => {
    table.dropColumn('review_channel')
    table.dropColumn('organization_id')
    table.dropColumn('certification_id')
    table.uuid('project_id').notNullable().alter()
  })
  await knex.raw('ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_verification_status_check')
  await knex.raw("ALTER TABLE projects ADD CONSTRAINT projects_verification_status_check CHECK (verification_status IN ('draft', 'pending', 'mentor_verified', 'institution_verified'))")
  await knex.schema.dropTableIfExists('certifications')
  await knex.raw('DROP INDEX IF EXISTS subscription_requests_one_pending_per_user')
  await knex.schema.dropTableIfExists('subscription_requests')
  await knex.raw('ALTER TABLE subscriptions DROP CONSTRAINT IF EXISTS subscriptions_owner_check')
  await knex('subscriptions').whereNull('user_id').del()
  await knex.schema.alterTable('subscriptions', (table) => {
    table.dropUnique(['organization_id'])
    table.dropColumn('organization_id')
    table.dropColumn('plan_code')
    table.uuid('user_id').notNullable().alter()
  })
  await knex.schema.dropTableIfExists('organization_memberships')
  await knex.schema.dropTableIfExists('organizations')
  await knex.schema.dropTableIfExists('subscription_plans')
}