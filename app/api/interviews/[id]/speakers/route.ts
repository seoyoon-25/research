import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import * as Sentry from '@sentry/nextjs'

// 화자 매핑 스키마
const UpdateSpeakersSchema = z.object({
  speakers: z.array(
    z.object({
      id: z.string(),
      name: z.string().min(1, '이름은 필수입니다').max(100),
      speakerOrigin: z.enum(['SOUTH_KOREAN', 'NORTH_KOREAN', 'UNKNOWN']).optional(),
    })
  ),
})

// GET: 화자 목록 조회 (샘플 발화, 세그먼트 수 포함)
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: interviewId } = await params

    // 인터뷰 및 프로젝트 권한 확인
    const interview = await prisma.interview.findFirst({
      where: {
        id: interviewId,
        deletedAt: null,
        project: {
          deletedAt: null,
          OR: [
            { userId: session.user.id },
            { members: { some: { userId: session.user.id } } },
          ],
        },
      },
    })

    if (!interview) {
      return NextResponse.json({ error: 'Interview not found' }, { status: 404 })
    }

    // Speaker 목록 조회 (세그먼트 수, 샘플 발화 포함)
    const speakers = await prisma.speaker.findMany({
      where: { interviewId },
      include: {
        _count: {
          select: { segments: true },
        },
        segments: {
          take: 1,
          orderBy: { startTime: 'asc' },
          select: {
            id: true,
            text: true,
            startTime: true,
            speakerOrigin: true,
          },
        },
      },
      orderBy: { label: 'asc' },
    })

    // 응답 형식 변환
    const formattedSpeakers = speakers.map((speaker) => ({
      id: speaker.id,
      label: speaker.label,
      name: speaker.name,
      segmentCount: speaker._count.segments,
      sampleSegment: speaker.segments[0]
        ? {
            id: speaker.segments[0].id,
            text: speaker.segments[0].text.slice(0, 100) + (speaker.segments[0].text.length > 100 ? '...' : ''),
            startTime: speaker.segments[0].startTime,
          }
        : null,
      speakerOrigin: speaker.segments[0]?.speakerOrigin || 'UNKNOWN',
    }))

    return NextResponse.json({ data: formattedSpeakers })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PATCH: 화자 이름 및 출신 매핑 저장
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: interviewId } = await params

    // 인터뷰 및 프로젝트 권한 확인
    const interview = await prisma.interview.findFirst({
      where: {
        id: interviewId,
        deletedAt: null,
        project: {
          deletedAt: null,
          OR: [
            { userId: session.user.id },
            { members: { some: { userId: session.user.id } } },
          ],
        },
      },
      include: {
        speakers: true,
      },
    })

    if (!interview) {
      return NextResponse.json({ error: 'Interview not found' }, { status: 404 })
    }

    const body = await req.json()
    const parsed = UpdateSpeakersSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    // 화자 ID 검증
    const validSpeakerIds = new Set(interview.speakers.map((s) => s.id))
    const invalidIds = parsed.data.speakers.filter((s) => !validSpeakerIds.has(s.id))
    if (invalidIds.length > 0) {
      return NextResponse.json(
        { error: `Invalid speaker IDs: ${invalidIds.map((s) => s.id).join(', ')}` },
        { status: 400 }
      )
    }

    // 트랜잭션으로 Speaker 및 TranscriptSegment 업데이트
    await prisma.$transaction(async (tx) => {
      for (const update of parsed.data.speakers) {
        // Speaker 이름 업데이트
        await tx.speaker.update({
          where: { id: update.id },
          data: { name: update.name },
        })

        // 해당 Speaker의 모든 TranscriptSegment speakerOrigin 업데이트
        if (update.speakerOrigin) {
          await tx.transcriptSegment.updateMany({
            where: {
              speakerId: update.id,
              interviewId,
            },
            data: {
              speakerOrigin: update.speakerOrigin,
            },
          })
        }
      }
    })

    // 업데이트된 Speaker 목록 반환
    const updatedSpeakers = await prisma.speaker.findMany({
      where: { interviewId },
      include: {
        _count: {
          select: { segments: true },
        },
        segments: {
          take: 1,
          orderBy: { startTime: 'asc' },
          select: {
            id: true,
            text: true,
            startTime: true,
            speakerOrigin: true,
          },
        },
      },
      orderBy: { label: 'asc' },
    })

    const formattedSpeakers = updatedSpeakers.map((speaker) => ({
      id: speaker.id,
      label: speaker.label,
      name: speaker.name,
      segmentCount: speaker._count.segments,
      sampleSegment: speaker.segments[0]
        ? {
            id: speaker.segments[0].id,
            text: speaker.segments[0].text.slice(0, 100) + (speaker.segments[0].text.length > 100 ? '...' : ''),
            startTime: speaker.segments[0].startTime,
          }
        : null,
      speakerOrigin: speaker.segments[0]?.speakerOrigin || 'UNKNOWN',
    }))

    return NextResponse.json({
      data: formattedSpeakers,
      message: 'Speakers updated successfully',
    })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
