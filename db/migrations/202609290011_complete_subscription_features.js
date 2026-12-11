const universityFeatures = [
  'Institution verification dashboard',
  'Student verification queue',
  'University reviewer accounts',
  'Verified institution badge',
  'Project and certification review tools',
  'Verification analytics',
  'Student employability reports',
]
const recruiterFeatures = [
  'Candidate search',
  'Skill and verification filters',
  'Save candidates',
  'Candidate comparison tools',
  'Verified project visibility',
  'Recruiter analytics',
  'Talent pipeline management',
]

export async function up(knex) {
  await knex('subscription_plans').whereIn('code', ['university-starter', 'university-professional', 'university-enterprise']).update({ features: JSON.stringify(universityFeatures) })
  await knex('subscription_plans').whereIn('code', ['recruiter-basic', 'recruiter-professional', 'recruiter-enterprise']).update({ features: JSON.stringify(recruiterFeatures) })
}

export async function down(knex) {
  await knex('subscription_plans').where({ code: 'university-starter' }).update({ features: JSON.stringify(['Institution verification dashboard', 'Student verification queue', 'University reviewer accounts', 'Project and certification review tools']) })
  await knex('subscription_plans').where({ code: 'university-professional' }).update({ features: JSON.stringify([...universityFeatures.filter((feature) => feature !== 'Verified institution badge')]) })
  await knex('subscription_plans').where({ code: 'university-enterprise' }).update({ features: JSON.stringify([...universityFeatures.filter((feature) => feature !== 'Verified institution badge'), 'Enterprise integrations']) })
  await knex('subscription_plans').where({ code: 'recruiter-basic' }).update({ features: JSON.stringify(['Candidate search', 'Skill and verification filters', 'Save candidates', 'Verified project visibility']) })
  await knex('subscription_plans').where({ code: 'recruiter-professional' }).update({ features: JSON.stringify(['Candidate search', 'Skill and verification filters', 'Save and compare candidates', 'Verified project visibility', 'Recruiter analytics', 'Talent pipeline management']) })
  await knex('subscription_plans').where({ code: 'recruiter-enterprise' }).update({ features: JSON.stringify(['Candidate search', 'Skill and verification filters', 'Save and compare candidates', 'Verified project visibility', 'Recruiter analytics', 'Talent pipeline management', 'Enterprise integrations']) })
}