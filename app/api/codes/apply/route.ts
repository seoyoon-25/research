import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import * as Sentry from '@sentry/nextjs'

// 코드 적용 요청 스키마
const ApplyCodeSchema = z.object({
  codeId: z.string().min(1, '코드 ID는 필수입니다'),
  segmentId: z.string().min(1, '세그먼트 ID는 필수입니다'),
  action: z.enum(['APPLY', 'REMOVE']),
})

// 일괄 적용 스키마
const BulkApplySchema = z.object({
  codeId: z.string().min(1, '코드 ID는 필수입니다'),
  segmentIds: z.array(z.string()).min(1, '세그먼트 ID 목록은 필수입니다'),
  action: z.enum(['APPLY', 'REMOVE']),
})

// POST: 코드 적용/제거
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()

    // 일괄 적용인지 단일 적용인지 확인
    const isBulk = 'segmentIds' in body

    if (isBulk) {
      return handleBulkApply(body, session.user.id)
    }

    const parsed = ApplyCodeSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const { codeId, segmentId, action } = parsed.data

    // 코드 존재 및 프로젝트 권한 확인
    const code = await prisma.code.findFirst({
      where: {
        id: codeId,
        deletedAt: null,
        project: {
          deletedAt: null,
          OR: [
            { userId: session.user.id },
            { members: { some: { userId: session.user.id } } },
          ],
        },
      },
      include: { project: true },
    })

    if (!code) {
      return NextResponse.json({ error: 'Code not found' }, { status: 404 })
    }

    // 세그먼트 존재 확인 (같은 프로젝트 소속)
    const segment = await prisma.transcriptSegment.findFirst({
      where: {
        id: segmentId,
        interview: {
          projectId: code.projectId,
          deletedAt: null,
        },
      },
      include: {
        interview: {
          select: { id: true, title: true },
        },
      },
    })

    if (!segment) {
      return NextResponse.json({ error: 'Segment not found' }, { status: 404 })
    }

    // 코드 적용 로그 생성 (감사 추적용 - 절대 삭제 안 함)
    const application = await prisma.codeApplication.create({
      data: {
        codeId,
        segmentId,
        userId: session.user.id,
        action,
      },
    })

    // 공출현 관계 업데이트 (APPLY 시)
    if (action === 'APPLY') {
      await updateCoOccurrences(code.projectId, segmentId, codeId)
    }

    return NextResponse.json({
      data: {
        id: application.id,
        codeId,
        segmentId,
        action,
        createdAt: application.createdAt.toISOString(),
      },
    })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// 일괄 적용 처리
async function handleBulkApply(body: unknown, userId: string) {
  const parsed = BulkApplySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  const { codeId, segmentIds, action } = parsed.data

  // 코드 존재 및 프로젝트 권한 확인
  const code = await prisma.code.findFirst({
    where: {
      id: codeId,
      deletedAt: null,
      project: {
        deletedAt: null,
        OR: [
          { userId },
          { members: { some: { userId } } },
        ],
      },
    },
  })

  if (!code) {
    return NextResponse.json({ error: 'Code not found' }, { status: 404 })
  }

  // 세그먼트들이 같은 프로젝트 소속인지 확인
  const segments = await prisma.transcriptSegment.findMany({
    where: {
      id: { in: segmentIds },
      interview: {
        projectId: code.projectId,
        deletedAt: null,
      },
    },
    select: { id: true },
  })

  const validSegmentIds = segments.map((s) => s.id)

  if (validSegmentIds.length === 0) {
    return NextResponse.json({ error: 'No valid segments found' }, { status: 404 })
  }

  // 트랜잭션으로 일괄 처리
  const applications = await prisma.$transaction(async (tx) => {
    // 코드 적용 로그 일괄 생성
    await tx.codeApplication.createMany({
      data: validSegmentIds.map((segmentId) => ({
        codeId,
        segmentId,
        userId,
        action,
      })),
    })

    // 생성된 적용 로그 조회
    return tx.codeApplication.findMany({
      where: {
        codeId,
        segmentId: { in: validSegmentIds },
        userId,
      },
      orderBy: { createdAt: 'desc' },
      take: validSegmentIds.length,
    })
  })

  // 공출현 관계 업데이트 (APPLY 시)
  if (action === 'APPLY') {
    for (const segmentId of validSegmentIds) {
      await updateCoOccurrences(code.projectId, segmentId, codeId)
    }
  }

  return NextResponse.json({
    data: {
      applied: applications.length,
      skipped: segmentIds.length - validSegmentIds.length,
      action,
    },
  })
}

// 공출현 관계 업데이트
async function updateCoOccurrences(
  projectId: string,
  segmentId: string,
  newCodeId: string
): Promise<void> {
  // 이 세그먼트에 적용된 다른 코드들 조회
  const existingApplications = await prisma.codeApplication.findMany({
    where: {
      segmentId,
      action: 'APPLY',
      codeId: { not: newCodeId },
    },
    select: { codeId: true },
    distinct: ['codeId'],
  })

  // 중복 제거 후 공출현 업데이트
  const existingCodeIds = Array.from(new Set(existingApplications.map((a) => a.codeId)))

  for (const existingCodeId of existingCodeIds) {
    // 정렬하여 일관된 순서 보장 (codeAId < codeBId)
    const [codeAId, codeBId] =
      existingCodeId < newCodeId
        ? [existingCodeId, newCodeId]
        : [newCodeId, existingCodeId]

    await prisma.codeCoOccurrence.upsert({
      where: {
        projectId_codeAId_codeBId: {
          projectId,
          codeAId,
          codeBId,
        },
      },
      update: {
        count: { increment: 1 },
      },
      create: {
        projectId,
        codeAId,
        codeBId,
        count: 1,
      },
    })
  }
}
