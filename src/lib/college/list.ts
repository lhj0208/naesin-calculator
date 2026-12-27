import type { College, CollegeEntry, CustomTrack, TrackType } from '../types'
import { findUniversity, tracksOf, type Track, type University } from './data'

export type Filter = '전체' | TrackType
export type Item = { id: string; universityId: string; type: TrackType } & (
  | { kind: 'track'; track: Track }
  | { kind: 'custom'; custom: CustomTrack }
)

export interface Group {
  entry: CollegeEntry
  university: University | undefined
  items: Item[]
}

const itemsOf = ({ universityId, custom }: CollegeEntry): Item[] => [
  ...tracksOf(universityId).map((track): Item => ({ kind: 'track', id: track.id, universityId, type: track.type, track })),
  ...custom.map((c): Item => ({ kind: 'custom', id: c.id, universityId, type: c.type, custom: c })),
]

/** 관심 전형은 위에 모아 한 번 더 보여주고, 대학별 목록에서도 빼지 않는다 */
export function buildList({ list, starred }: College, filter: Filter): { starred: Item[]; groups: Group[] } {
  const matches = (item: Item) => filter === '전체' || item.type === filter
  const all = list.flatMap(itemsOf)
  return {
    starred: starred.flatMap(id => all.find(item => item.id === id) ?? []).filter(matches),
    groups: list.flatMap(entry => {
      const items = itemsOf(entry).filter(matches)
      if (filter !== '전체' && items.length === 0) return []
      return [{ entry, university: findUniversity(entry.universityId), items }]
    }),
  }
}

export const findItem = ({ list }: College, id: string): Item | undefined => list.flatMap(itemsOf).find(item => item.id === id)
