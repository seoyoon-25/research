// 공통 타입 정의
import type {
  Project,
  ProjectMember,
  Interview,
  TranscriptSegment,
  Speaker,
  Code,
  CodeApplication,
  Memo,
  ReflexivityLog,
  YoutubeVideo,
  Comment,
  CodeCoOccurrence,
  Job,
  User,
  ProjectModule,
  ProjectRole,
  InterviewStatus,
  SpeakerOrigin,
  CodeLevel,
  CodeAction,
  JobStatus,
} from '@prisma/client'

// ==================== API 응답 타입 ====================

export interface ApiResponse<T> {
  data?: T
  error?: string | Record<string, string[]>
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

// ==================== Project 관련 타입 ====================

export type ProjectWithRelations = Project & {
  user: Pick<User, 'id' | 'name' | 'email' | 'image'>
  members: (ProjectMember & {
    user: Pick<User, 'id' | 'name' | 'email' | 'image'>
  })[]
  _count?: {
    interviews: number
    codes: number
    memos: number
    youtubeVideos: number
  }
}

// ==================== Interview 관련 타입 ====================

export type InterviewWithRelations = Interview & {
  speakers: Speaker[]
  segments: TranscriptSegmentWithCodes[]
  _count?: {
    segments: number
  }
}

export type TranscriptSegmentWithCodes = TranscriptSegment & {
  speaker: Speaker | null
  codeApplications: (CodeApplication & {
    code: Pick<Code, 'id' | 'name' | 'color' | 'level'>
    user: Pick<User, 'id' | 'name'>
  })[]
}

// ==================== Code 관련 타입 ====================

export type CodeWithHierarchy = Code & {
  parent: Pick<Code, 'id' | 'name' | 'level'> | null
  children: Pick<Code, 'id' | 'name' | 'level'>[]
  _count?: {
    codeApplications: number
    children: number
  }
}

// 코드북 네트워크 그래프용 타입
export interface NetworkNode {
  id: string
  name: string
  level: CodeLevel
  frequency: number
  color?: string
}

export interface NetworkEdge {
  source: string
  target: string
  weight: number // 공출현 횟수
}

// ==================== YouTube 관련 타입 ====================

export type YoutubeVideoWithComments = YoutubeVideo & {
  comments: Comment[]
  _count?: {
    comments: number
  }
}

// ==================== 작업자 색상 시스템 ====================

export const WORKER_COLORS = [
  '#1D9E75', // teal
  '#534AB7', // purple
  '#D85A30', // coral
  '#BA7517', // amber
] as const

export type WorkerColor = (typeof WORKER_COLORS)[number]

// ==================== Re-export Prisma Enums & Types ====================

export type {
  Project,
  ProjectMember,
  Interview,
  TranscriptSegment,
  Speaker,
  Code,
  CodeApplication,
  Memo,
  ReflexivityLog,
  YoutubeVideo,
  Comment,
  CodeCoOccurrence,
  Job,
  User,
}

export {
  ProjectModule,
  ProjectRole,
  InterviewStatus,
  SpeakerOrigin,
  CodeLevel,
  CodeAction,
  JobStatus,
}
