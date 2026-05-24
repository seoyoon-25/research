/**
 * 환경 변수 검증 및 타입 안전 접근
 * 모든 환경 변수는 이 파일을 통해서만 접근할 것
 * process.env 직접 접근 금지 (이 파일 제외)
 */

import { z } from 'zod'

const envSchema = z.object({
  // ==================== Database ====================
  DATABASE_URL: z.string().min(1, 'DATABASE_URL은 필수입니다'),

  // ==================== NextAuth ====================
  NEXTAUTH_SECRET: z.string().min(1, 'NEXTAUTH_SECRET은 필수입니다'),
  NEXTAUTH_URL: z.string().url('NEXTAUTH_URL은 유효한 URL이어야 합니다'),

  // ==================== Google OAuth ====================
  GOOGLE_CLIENT_ID: z.string().min(1, 'GOOGLE_CLIENT_ID는 필수입니다'),
  GOOGLE_CLIENT_SECRET: z.string().min(1, 'GOOGLE_CLIENT_SECRET은 필수입니다'),

  // ==================== AI (선택) ====================
  ANTHROPIC_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),

  // ==================== YouTube (선택) ====================
  YOUTUBE_API_KEY: z.string().optional(),

  // ==================== Sentry (선택) ====================
  SENTRY_DSN: z.string().optional(),

  // ==================== Node 환경 ====================
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
})

export type Env = z.infer<typeof envSchema>

function validateEnv(): Env {
  const parsed = envSchema.safeParse(process.env)

  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    const errorMessages = Object.entries(errors)
      .map(([field, messages]) => `  - ${field}: ${messages?.join(', ')}`)
      .join('\n')

    console.error('❌ 환경 변수 검증 실패:\n' + errorMessages)
    console.error('\n.env.local 파일을 확인하세요.')

    // 서버 시작 실패
    throw new Error('필수 환경 변수가 누락되었습니다')
  }

  return parsed.data
}

// 앱 시작 시 즉시 검증
export const env = validateEnv()

// 유틸리티
export const isDev = env.NODE_ENV === 'development'
export const isProd = env.NODE_ENV === 'production'
export const isTest = env.NODE_ENV === 'test'
