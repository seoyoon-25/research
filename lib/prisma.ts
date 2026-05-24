/**
 * Prisma 클라이언트 싱글톤
 * - 개발 환경에서 Hot Reload로 인한 다중 연결 방지
 * - Prisma 7.x에서는 driver adapter 필요
 */

import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import { getDatabaseUrl, isDev } from '@/lib/env'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function createPrismaClient(): PrismaClient {
  const connectionString = getDatabaseUrl()
  const pool = new Pool({ connectionString })
  const adapter = new PrismaPg(pool)

  return new PrismaClient({
    adapter,
    log: isDev() ? ['query', 'error', 'warn'] : ['error'],
  })
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (isDev()) {
  globalForPrisma.prisma = prisma
}
