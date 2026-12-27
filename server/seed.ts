import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import type pg from 'pg'
import { exampleFamilies } from '../shared/examples.ts'
import type { PublicMission, Role } from '../shared/types.ts'
import { createPool, tx } from './db.ts'
import { newPublicId } from './families.ts'

/**
 * Stores the Santoso example as a real family, for tests and for looking at locally.
 * Every private field starts with PRIVATE-, so a leak is easy to spot.
 */
export async function seedFamily(pool: pg.Pool, { listed = true, published = true, partner = true } = {}): Promise<{ publicId: string; userIds: Record<Role, string> }> {
  const f = exampleFamilies(en => en)[0]
  const publicId = newPublicId()
  const userIds = { wife: randomUUID() as string, husband: randomUUID() as string }
  await tx(pool, async c => {
    for (const role of ['wife', 'husband'] as const) {
      await c.query('insert into "user" (id, name, email, "emailVerified") values ($1, $2, $3, true)', [userIds[role], `PRIVATE-${role}`, `${userIds[role]}@example.com`])
    }
    const { rows: [{ id: familyId }] } = await c.query(
      `insert into family (public_id, name, name_is_auto, description, starting_year, listed_in_gallery, created_by, created_name)
       values ($1, $2, false, 'PRIVATE-description', $3, $4, $5, 'PRIVATE-created name') returning id`,
      [publicId, f.name.auto ? '' : f.name.text, f.startingYear, listed, userIds.wife])
    for (const role of partner ? ['wife', 'husband'] as const : ['wife'] as const) {
      await c.query('insert into family_member (family_id, user_id, role, name) values ($1, $2, $3, $4)', [familyId, userIds[role], role, f.members[role]!.name])
    }

    const valueIds = new Map<string, string>()
    for (const [i, v] of f.values.entries()) {
      const { rows: [{ id }] } = await c.query(
        `insert into family_value (family_id, preset_key, name, note, quadrant, position) values ($1, $2, $3, 'PRIVATE-note', $4, $5) returning id`,
        [familyId, v.presetKey, v.name, v.quadrant, i])
      valueIds.set(v.id, id)
    }
    const real = (ids: string[]) => ids.map(id => valueIds.get(id)!)
    await c.query('insert into family_vision (family_id, title, statement, horizon_year, value_ids) values ($1, $2, $3, $4, $5)',
      [familyId, f.vision!.title, f.vision!.statement, f.vision!.horizonYear, real(f.vision!.valueIds)])

    const snapshot: PublicMission[] = []
    for (const [i, m] of f.missions.entries()) {
      const { rows: [{ id }] } = await c.query(
        `insert into mission (owner_user_id, family_id, shared, title, description, category, start_year, years, classification, value_must, value_want, value_can,
           expected_outcome, priority_column, position, planned, status, submitted_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, now()) returning id`,
        [userIds[m.by], familyId, m.shared, m.title, m.description, m.category, m.startYear, m.years, m.flag, m.must, m.want, m.can,
          m.outcome, m.column, i, published, m.status])
      const milestones = []
      for (const s of m.milestones) {
        const { rows: [row] } = await c.query('insert into mission_milestone (mission_id, title, years_after_start, done) values ($1, $2, $3, $4) returning id', [id, s.title, s.after, s.done])
        milestones.push({ ...s, id: row.id })
      }
      for (const v of real(m.valueIds)) await c.query('insert into mission_value values ($1, $2)', [id, v])
      snapshot.push({ ...m, id, valueIds: real(m.valueIds), milestones })
    }
    if (published) {
      await c.query('insert into roadmap_version (family_id, number, published_by, confirmed_by_wife, confirmed_by_husband, snapshot) values ($1, 1, $2, true, true, $3)',
        [familyId, userIds.husband, JSON.stringify(snapshot)])
      await c.query(`update family set review_state = 'finished', confirmed_by_wife = true, confirmed_by_husband = true, plan_changed = false where id = $1`, [familyId])
    }
  })
  return { publicId, userIds }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pool = createPool(process.env.DATABASE_URL ?? 'postgres://roadmap:roadmap@127.0.0.1:5435/roadmap')
  const { publicId } = await seedFamily(pool)
  console.log(`added a family at /f/${publicId}`)
  await pool.end()
}
