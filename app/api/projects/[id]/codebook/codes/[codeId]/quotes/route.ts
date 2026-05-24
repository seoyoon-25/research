import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import * as Sentry from '@sentry/nextjs'

export interface Quote {
  id: string
  text: string
  startTime: number
  endTime: number
  interviewTitle: string
  interviewId: string
  speakerName: string | null
  appliedAt: string
  appliedBy: {
    id: string
    name: string | null
  }
}

// GET: 특정 코드가 적용된 인용구(세그먼트) 목록
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; codeId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: projectId, codeId } = await params
    const searchParams = req.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1', 10)
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 100)

    // 프로젝트 권한 확인
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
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

    // 코드 존재 확인
    const code = await prisma.code.findFirst({
      where: {
        id: codeId,
        projectId,
        deletedAt: null,
      },
    })

    if (!code) {
      return NextResponse.json({ error: 'Code not found' }, { status: 404 })
    }

    const skip = (page - 1) * limit

    // 코드 적용 목록 조회 (APPLY 액션만) - 페이지네이션 적용
    const [applications, total] = await Promise.all([
      prisma.codeApplication.findMany({
        where: {
          codeId,
          action: 'APPLY',
        },
        include: {
          segment: {
            include: {
              interview: {
                select: {
                  id: true,
                  title: true,
                },
              },
              speaker: {
                select: {
                  name: true,
                },
              },
            },
          },
          user: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.codeApplication.count({
        where: {
          codeId,
          action: 'APPLY',
        },
      }),
    ])

    // 응답 형식 변환
    const quotes: Quote[] = applications.map((app) => ({
      id: app.id,
      text: app.segment.text,
      startTime: app.segment.startTime,
      endTime: app.segment.endTime,
      interviewTitle: app.segment.interview.title,
      interviewId: app.segment.interview.id,
      speakerName: app.segment.speaker?.name || null,
      appliedAt: app.createdAt.toISOString(),
      appliedBy: {
        id: app.user.id,
        name: app.user.name,
      },
    }))

    return NextResponse.json({
      data: {
        code: {
          id: code.id,
          name: code.name,
          level: code.level,
          description: code.description,
        },
        quotes,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
