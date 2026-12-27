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
/** `month`, from 1 to 12, where someone gave one. */
export type PublicMilestone = { id: string; title: string; after: number; month?: number | null; done: boolean }
export type PublicMission = {
  id: string; by: Role; shared: boolean; title: string; description: string; category: string
  flag: Flag; must: number; want: number; can: number; startYear: number; startMonth?: number | null; years: number
  status: Status; column: Column; valueIds: string[]; outcome: string; milestones: PublicMilestone[]
}
/** A mission as its author writes it. */
export type WrittenMission = Pick<PublicMission, 'id' | 'title' | 'description' | 'category' | 'flag' | 'must' | 'want' | 'can'
  | 'startYear' | 'startMonth' | 'years' | 'valueIds' | 'outcome' | 'milestones' | 'shared' | 'status' | 'column'> & {
  importance: number; submitted: boolean
  /** Its place among the others, and on the board of priorities. */
  position: number; movedBy: Role | null
  /** Whether it is on the yearly plan, and the mission it waits for. */
  planned: boolean; dependsOn: string | null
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

export type Notice = { id: string; type: 'joined' | 'declined' | 'left' | 'moved' | 'submitted' | 'started' | 'confirmed' | 'published'; params: Record<string, string | number>; at: string; read: boolean }
/** What one of them did with the plan, newest first. */
export type Activity = {
  id: string; by: Role; name: string; at: string; params: Record<string, string | number>
  type: 'started' | 'finished' | 'skipped' | 'moved' | 'shared' | 'combined' | 'planned' | 'unplanned' | 'confirmed' | 'published'
}
/** How far the two of them are in deciding together. `changed` when the plan is not what was published last. */
export type Review = { state: 'before' | 'open' | 'finished' | 'skipped'; confirmed: Record<Role, boolean>; changed: boolean }
export type Note = { id: string; by: Role; name: string; text: string; at: string }
export type Invitation = { status: 'pending' | 'expired' | 'accepted' | 'declined' | 'revoked'; url: string | null; expiresAt: string }
/** What one partner may see of their own family. Never sent to anyone else. */
export type MemberFamily = PublicFamily & {
  role: Role; listed: boolean; description: string
  /** The invited partner's name, empty once they have joined. */
  partnerName: string
  /** Why each value matters, by value id. */
  notes: Record<string, string>
  /** The latest share link. Its address is there only while it works. */
  invitation: Invitation | null
  /** The vision as it is being written; `vision` is there only once it has a statement. */
  visionDraft: {
    title: string; statement: string; horizonYear: number | null; valueIds: string[]; skipped: boolean
    agreed: Record<Role, boolean>; image: string | null; discussion: Note[]
  }
  /** What each has written. The partner's are null until every one of them is submitted. */
  written: { mine: WrittenMission[]; partner: WrittenMission[] | null }
  review: Review
  /** What they wrote to each other about a mission, by mission id. */
  talk: Record<string, Note[]>
  activity: Activity[]
}
