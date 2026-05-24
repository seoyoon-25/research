/**
 * 환경 변수 검증 및 타입 안전 접근
 * - 서버 환경변수: 서버 컴포넌트/API Route에서만 접근
 * - 빌드 시점이 아닌 런타임 첫 접근 시 검증 (lazy validation)
 */

import { z } from 'zod'

// 서버 환경변수 스키마 (NEXT_PUBLIC_ 없는 것들)
const serverEnvSchema = z.object({
  // Database
  DATABASE_URL: z.string().min(1, 'DATABASE_URL은 필수입니다'),

  // NextAuth
  NEXTAUTH_SECRET: z.string().min(1, 'NEXTAUTH_SECRET은 필수입니다'),
  NEXTAUTH_URL: z.string().url('NEXTAUTH_URL은 유효한 URL이어야 합니다'),

  // Google OAuth
  GOOGLE_CLIENT_ID: z.string().min(1, 'GOOGLE_CLIENT_ID는 필수입니다'),
  GOOGLE_CLIENT_SECRET: z.string().min(1, 'GOOGLE_CLIENT_SECRET은 필수입니다'),

  // AI (선택)
  ANTHROPIC_API_KEY: z.string().optional().default(''),
  OPENAI_API_KEY: z.string().optional().default(''),

  // YouTube (선택)
  YOUTUBE_API_KEY: z.string().optional().default(''),

  // Sentry (선택)
  SENTRY_DSN: z.string().optional().default(''),

  // Node 환경
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
})

export type ServerEnv = z.infer<typeof serverEnvSchema>

// 싱글톤 캐시
let cachedEnv: ServerEnv | null = null

/**
 * 서버 환경변수 가져오기 (lazy validation)
 * - 첫 호출 시 검증 및 캐싱
 * - 이후 호출은 캐시된 값 반환
 */
export function getServerEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv
  }

  const parsed = serverEnvSchema.safeParse(process.env)

  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    const errorMessages = Object.entries(errors)
      .map(([field, messages]) => `  - ${field}: ${messages?.join(', ')}`)
      .join('\n')

    console.error('❌ 환경 변수 검증 실패:\n' + errorMessages)
    throw new Error(`필수 환경 변수가 누락되었습니다:\n${errorMessages}`)
  }

  cachedEnv = parsed.data
  return cachedEnv
}

// 개별 환경변수 getter (lazy)
export function getDatabaseUrl(): string {
  return getServerEnv().DATABASE_URL
}

export function getNextAuthSecret(): string {
  return getServerEnv().NEXTAUTH_SECRET
}

export function getNextAuthUrl(): string {
  return getServerEnv().NEXTAUTH_URL
}

export function getGoogleClientId(): string {
  return getServerEnv().GOOGLE_CLIENT_ID
}

export function getGoogleClientSecret(): string {
  return getServerEnv().GOOGLE_CLIENT_SECRET
}

export function getAnthropicApiKey(): string {
  return getServerEnv().ANTHROPIC_API_KEY
}

export function getOpenAiApiKey(): string {
  return getServerEnv().OPENAI_API_KEY
}

export function getYoutubeApiKey(): string {
  return getServerEnv().YOUTUBE_API_KEY
}

export function getSentryDsn(): string {
  return getServerEnv().SENTRY_DSN
}

export function getNodeEnv(): 'development' | 'production' | 'test' {
  return getServerEnv().NODE_ENV
}

// 유틸리티
export function isDev(): boolean {
  return getNodeEnv() === 'development'
}

export function isProd(): boolean {
  return getNodeEnv() === 'production'
}

export function isTest(): boolean {
  return getNodeEnv() === 'test'
}
