export type Lang = 'en' | 'id'
/** Picks the text for the reader's language. Every text needs both, so a missing one is a type error. */
export type T = (en: string, id: string) => string
export type Role = 'wife' | 'husband'
export type Flag = 'must' | 'want' | 'can'
export type Quadrant = 'do' | 'plan' | 'share' | 'later'
export type Column = 'must' | 'want' | 'could' | 'later'
export type Status = 'planned' | 'active' | 'done' | 'paused'

/** An automatic name is composed from the joined partners' names in the reader's language. */
export type FamilyName = { auto: true; names: string[] } | { auto: false; text: string }
export type PublicValue = { id: string; presetKey: string | null; name: string; quadrant: Quadrant | null }
export type PublicMilestone = { id: string; title: string; after: number; done: boolean }
export type PublicMission = {
  id: string; by: Role; shared: boolean; title: string; description: string; category: string
  flag: Flag; must: number; want: number; can: number; startYear: number; years: number
  status: Status; column: Column; valueIds: string[]; outcome: string; milestones: PublicMilestone[]
}
/** Everything anyone may see of a listed family. Adding a field here makes it public. */
export type PublicFamily = {
  id: string; example: boolean; name: FamilyName; members: Record<Role, { name: string } | null>
  startingYear: number
  vision: { title: string; statement: string; horizonYear: number; valueIds: string[] } | null
  values: PublicValue[]; missions: PublicMission[]
  version: { number: number; publishedAt: string } | null
}
export type GalleryCard = Pick<PublicFamily, 'id' | 'example' | 'name' | 'members' | 'startingYear'> & {
  horizonYear: number; vision: string; values: PublicValue[]; valueCount: number
  missionEnds: number[]; published: boolean
}
