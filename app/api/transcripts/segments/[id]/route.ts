import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import * as Sentry from '@sentry/nextjs'

// 세그먼트 업데이트 스키마
const UpdateSegmentSchema = z.object({
  text: z.string().min(1, '텍스트는 필수입니다').optional(),
  speakerId: z.string().optional(),
  speakerOrigin: z.enum(['SOUTH_KOREAN', 'NORTH_KOREAN', 'UNKNOWN']).optional(),
})

// GET: 세그먼트 상세 조회
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: segmentId } = await params

    const segment = await prisma.transcriptSegment.findFirst({
      where: {
        id: segmentId,
        interview: {
          deletedAt: null,
          project: {
            deletedAt: null,
            OR: [
              { userId: session.user.id },
              { members: { some: { userId: session.user.id } } },
            ],
          },
        },
      },
      include: {
        speaker: true,
        codeApplications: {
          include: {
            code: true,
            user: {
              select: { id: true, name: true },
            },
          },
        },
        memos: {
          include: {
            user: {
              select: { id: true, name: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!segment) {
      return NextResponse.json({ error: 'Segment not found' }, { status: 404 })
    }

    return NextResponse.json({ data: segment })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PATCH: 세그먼트 텍스트/화자 업데이트
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: segmentId } = await params

    // 세그먼트 및 권한 확인
    const segment = await prisma.transcriptSegment.findFirst({
      where: {
        id: segmentId,
        interview: {
          deletedAt: null,
          project: {
            deletedAt: null,
            OR: [
              { userId: session.user.id },
              { members: { some: { userId: session.user.id } } },
            ],
          },
        },
      },
      include: {
        interview: true,
      },
    })

    if (!segment) {
      return NextResponse.json({ error: 'Segment not found' }, { status: 404 })
    }

    const body = await req.json()
    const parsed = UpdateSegmentSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    // 업데이트 데이터 구성
    const updateData: Record<string, unknown> = {}

    if (parsed.data.text !== undefined) {
      updateData.text = parsed.data.text
      updateData.isAiSuggested = false // 사용자가 수정하면 AI 제안 해제
    }

    if (parsed.data.speakerId !== undefined) {
      // 화자가 해당 인터뷰에 속하는지 확인
      const speaker = await prisma.speaker.findFirst({
        where: {
          id: parsed.data.speakerId,
          interviewId: segment.interviewId,
        },
      })

      if (!speaker) {
        return NextResponse.json({ error: 'Invalid speaker' }, { status: 400 })
      }

      updateData.speakerId = parsed.data.speakerId
    }

    if (parsed.data.speakerOrigin !== undefined) {
      updateData.speakerOrigin = parsed.data.speakerOrigin
    }

    // 업데이트 실행
    const updated = await prisma.transcriptSegment.update({
      where: { id: segmentId },
      data: updateData,
      include: {
        speaker: true,
        codeApplications: {
          include: {
            code: true,
            user: {
              select: { id: true, name: true },
            },
          },
        },
      },
    })

    return NextResponse.json({
      data: updated,
      message: 'Segment updated successfully',
    })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE: 세그먼트 삭제
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: segmentId } = await params

    // 세그먼트 및 권한 확인
    const segment = await prisma.transcriptSegment.findFirst({
      where: {
        id: segmentId,
        interview: {
          deletedAt: null,
          project: {
            deletedAt: null,
            OR: [
              { userId: session.user.id },
              { members: { some: { userId: session.user.id } } },
            ],
          },
        },
      },
    })

    if (!segment) {
      return NextResponse.json({ error: 'Segment not found' }, { status: 404 })
    }

    await prisma.transcriptSegment.delete({
      where: { id: segmentId },
    })

    return NextResponse.json({ message: 'Segment deleted successfully' })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
