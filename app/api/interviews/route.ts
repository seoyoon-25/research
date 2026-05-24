import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import * as Sentry from '@sentry/nextjs'

// 인터뷰 생성 스키마
const CreateInterviewSchema = z.object({
  projectId: z.string().min(1, '프로젝트 ID는 필수입니다'),
  title: z.string().min(1, '제목은 필수입니다').max(200),
  description: z.string().max(1000).optional(),
  participantCode: z.string().max(50).optional(), // 예: P01, P02
})

// POST: 인터뷰 생성
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const parsed = CreateInterviewSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    // 프로젝트 접근 권한 확인
    const project = await prisma.project.findFirst({
      where: {
        id: parsed.data.projectId,
        deletedAt: null,
        OR: [
          { userId: session.user.id },
          { members: { some: { userId: session.user.id } } },
        ],
      },
    })

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    // 인터뷰 생성
    const interview = await prisma.interview.create({
      data: {
        title: parsed.data.title,
        description: parsed.data.description,
        participantCode: parsed.data.participantCode,
        status: 'PENDING',
        projectId: parsed.data.projectId,
      },
      include: {
        speakers: true,
        _count: {
          select: { segments: true },
        },
      },
    })

    return NextResponse.json({ data: interview }, { status: 201 })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
