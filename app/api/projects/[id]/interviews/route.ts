import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import * as Sentry from '@sentry/nextjs'

// 인터뷰 생성 스키마
const CreateInterviewSchema = z.object({
  title: z.string().min(1, '제목은 필수입니다').max(200),
  description: z.string().optional(),
  participantCode: z.string().max(20).optional(),
})

// GET: 프로젝트의 인터뷰 목록 조회
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: projectId } = await params
    const searchParams = req.nextUrl.searchParams
    const status = searchParams.get('status') as 'PENDING' | 'PROCESSING' | 'DONE' | 'FAILED' | null
    const page = parseInt(searchParams.get('page') || '1', 10)
    const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10), 100)
    const skip = (page - 1) * limit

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

    // 인터뷰 목록 조회
    const [interviews, total] = await Promise.all([
      prisma.interview.findMany({
        where: {
          projectId,
          deletedAt: null,
          ...(status && { status }),
        },
        include: {
          _count: {
            select: {
              segments: true,
              speakers: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.interview.count({
        where: {
          projectId,
          deletedAt: null,
          ...(status && { status }),
        },
      }),
    ])

    // 응답 형식 변환
    const formattedInterviews = interviews.map((interview) => ({
      id: interview.id,
      title: interview.title,
      description: interview.description,
      participantCode: interview.participantCode,
      audioUrl: interview.audioUrl,
      duration: interview.duration,
      status: interview.status,
      segmentCount: interview._count.segments,
      speakerCount: interview._count.speakers,
      createdAt: interview.createdAt.toISOString(),
      updatedAt: interview.updatedAt.toISOString(),
    }))

    return NextResponse.json({
      data: formattedInterviews,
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

// POST: 새 인터뷰 생성
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: projectId } = await params
    const body = await req.json()

    const parsed = CreateInterviewSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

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

    const { title, description, participantCode } = parsed.data

    // 인터뷰 생성
    const interview = await prisma.interview.create({
      data: {
        title,
        description,
        participantCode,
        projectId,
        status: 'PENDING',
      },
    })

    return NextResponse.json({
      data: {
        id: interview.id,
        title: interview.title,
        description: interview.description,
        participantCode: interview.participantCode,
        status: interview.status,
        createdAt: interview.createdAt.toISOString(),
      },
    }, { status: 201 })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
