import { randomInt } from 'node:crypto'
import type pg from 'pg'
import type { Role } from '../shared/types.ts'
import { tx } from './db.ts'

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'
const newPublicId = () => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')

/** From October on, a new family starts with the coming year. */
const firstYear = (now = new Date()) => now.getFullYear() + (now.getMonth() >= 9 ? 1 : 0)

/** Starts a family, or returns the one this person already has. */
export async function createFamily(pool: pg.Pool, userId: string, input: { name: string; role: Role }): Promise<{ publicId: string }> {
  try {
    return await tx(pool, async c => {
      const publicId = newPublicId()
      const { rows: [f] } = await c.query(
        'insert into family (public_id, starting_year, created_by, created_name) values ($1, $2, $3, $4) returning id', [publicId, firstYear(), userId, input.name])
      await c.query('insert into family_member (family_id, user_id, role, name) values ($1, $2, $3, $4)', [f.id, userId, input.role, input.name])
      return { publicId }
    })
  } catch (e) {
    if ((e as { code?: string }).code !== '23505') throw e
    const { rows: [f] } = await pool.query('select public_id from family f join family_member m on m.family_id = f.id where m.user_id = $1', [userId])
    if (!f) throw e
    return { publicId: f.public_id }
  }
}
