import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { transcribeAudio } from '@/lib/whisper'
import { classifySpeakers } from '@/lib/anthropic'
import { z } from 'zod'
import * as Sentry from '@sentry/nextjs'

// 전사 요청 스키마
const TranscribeSchema = z.object({
  interviewId: z.string().min(1, '인터뷰 ID는 필수입니다'),
  skipSpeakerClassification: z.boolean().optional().default(false),
})

// POST: Whisper 전사 실행
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const parsed = TranscribeSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const { interviewId, skipSpeakerClassification } = parsed.data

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
      include: { project: true },
    })

    if (!interview) {
      return NextResponse.json({ error: 'Interview not found' }, { status: 404 })
    }

    // 음성 파일 확인
    if (!interview.audioUrl) {
      return NextResponse.json(
        { error: 'No audio file uploaded for this interview' },
        { status: 400 }
      )
    }

    // 이미 처리 중인 Job이 있는지 확인
    const existingJob = await prisma.job.findFirst({
      where: {
        interviewId,
        type: 'TRANSCRIBE',
        status: { in: ['PENDING', 'PROCESSING'] },
      },
    })

    if (existingJob) {
      return NextResponse.json(
        { error: 'Transcription already in progress', jobId: existingJob.id },
        { status: 409 }
      )
    }

    // Job 생성
    const job = await prisma.job.create({
      data: {
        type: 'TRANSCRIBE',
        status: 'PENDING',
        payload: {
          audioUrl: interview.audioUrl,
          skipSpeakerClassification,
        },
        projectId: interview.projectId,
        interviewId,
        userId: session.user.id,
      },
    })

    // 인터뷰 상태 업데이트
    await prisma.interview.update({
      where: { id: interviewId },
      data: { status: 'PROCESSING' },
    })

    // 백그라운드 전사 실행 (비동기, 응답 대기 없음)
    processTranscription(job.id, interviewId, interview.audioUrl, skipSpeakerClassification).catch(
      (error) => {
        console.error('Background transcription failed:', error)
        Sentry.captureException(error)
      }
    )

    return NextResponse.json(
      {
        data: {
          jobId: job.id,
          status: 'PROCESSING',
          message: 'Transcription started. This may take several minutes.',
        },
      },
      { status: 202 }
    )
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * 백그라운드 전사 처리
 */
async function processTranscription(
  jobId: string,
  interviewId: string,
  audioUrl: string,
  skipSpeakerClassification: boolean
): Promise<void> {
  try {
    // Job 상태를 PROCESSING으로 업데이트
    await prisma.job.update({
      where: { id: jobId },
      data: { status: 'PROCESSING' },
    })

    // 1. Whisper API 호출
    console.log(`[Transcribe] Starting Whisper for interview ${interviewId}`)
    const whisperResult = await transcribeAudio(audioUrl)
    console.log(`[Transcribe] Whisper completed: ${whisperResult.segments.length} segments`)

    if (whisperResult.segments.length === 0) {
      throw new Error('No segments returned from Whisper')
    }

    // 2. 기존 세그먼트/화자 삭제 (재전사 시) - 트랜잭션으로 원자성 보장
    await prisma.$transaction([
      prisma.transcriptSegment.deleteMany({ where: { interviewId } }),
      prisma.speaker.deleteMany({ where: { interviewId } }),
    ])

    // 3. 기본 화자 생성 (Whisper는 화자 구분을 하지 않으므로 기본값)
    const defaultSpeaker = await prisma.speaker.create({
      data: {
        name: '화자 1',
        label: 'SPEAKER_01',
        interviewId,
      },
    })

    // 4. TranscriptSegment 일괄 저장
    const segmentData = whisperResult.segments.map((seg) => ({
      text: seg.text,
      startTime: seg.start,
      endTime: seg.end,
      speakerId: defaultSpeaker.id,
      interviewId,
      isAiSuggested: true,
      speakerOrigin: 'UNKNOWN' as const,
    }))

    await prisma.transcriptSegment.createMany({
      data: segmentData,
    })

    // 5. 인터뷰 duration 업데이트
    await prisma.interview.update({
      where: { id: interviewId },
      data: {
        duration: Math.ceil(whisperResult.duration),
      },
    })

    // 6. 화자 분류 (옵션)
    if (!skipSpeakerClassification && whisperResult.segments.length > 0) {
      try {
        console.log(`[Transcribe] Starting speaker classification`)
        await classifyAndUpdateSpeakers(interviewId, whisperResult.segments)
        console.log(`[Transcribe] Speaker classification completed`)
      } catch (classifyError) {
        // 화자 분류 실패해도 전사는 성공으로 처리
        console.error('Speaker classification failed:', classifyError)
        Sentry.captureException(classifyError)
      }
    }

    // 7. Job 및 Interview 상태 업데이트
    await prisma.job.update({
      where: { id: jobId },
      data: {
        status: 'DONE',
        result: {
          segmentCount: whisperResult.segments.length,
          duration: whisperResult.duration,
          language: whisperResult.language,
        },
      },
    })

    await prisma.interview.update({
      where: { id: interviewId },
      data: { status: 'DONE' },
    })

    console.log(`[Transcribe] Completed for interview ${interviewId}`)
  } catch (error) {
    console.error(`[Transcribe] Failed for interview ${interviewId}:`, error)

    // 실패 상태 업데이트
    await prisma.job.update({
      where: { id: jobId },
      data: {
        status: 'FAILED',
        result: {
          error: error instanceof Error ? error.message : 'Unknown error',
        },
      },
    })

    await prisma.interview.update({
      where: { id: interviewId },
      data: { status: 'FAILED' },
    })

    throw error
  }
}

/**
 * Claude를 사용한 화자 분류 및 업데이트
 */
async function classifyAndUpdateSpeakers(
  interviewId: string,
  segments: { text: string; start: number; end: number }[]
): Promise<void> {
  // 세그먼트를 분류용 형식으로 변환
  const segmentInputs = segments.map((seg, index) => ({
    index,
    text: seg.text,
    startTime: seg.start,
  }))

  // Claude API 호출
  const diarizationResult = await classifySpeakers(segmentInputs)

  // 화자 정보로 Speaker 레코드 생성
  const speakerMap: Record<string, string> = {}

  for (const speaker of diarizationResult.speakers) {
    // 기존 화자 찾기 또는 새로 생성
    let dbSpeaker = await prisma.speaker.findFirst({
      where: {
        interviewId,
        label: speaker.label.replace(/화자\s*/, 'SPEAKER_').padEnd(10, '0').slice(0, 10),
      },
    })

    if (!dbSpeaker) {
      dbSpeaker = await prisma.speaker.create({
        data: {
          name: speaker.label,
          label: speaker.label.replace(/화자\s*(\d+)/, 'SPEAKER_$1').padStart(10, '0'),
          interviewId,
        },
      })
    }

    speakerMap[speaker.label] = dbSpeaker.id
  }

  // 세그먼트 목록 가져오기 (순서대로)
  const dbSegments = await prisma.transcriptSegment.findMany({
    where: { interviewId },
    orderBy: { startTime: 'asc' },
  })

  // 각 세그먼트의 speakerId 및 speakerOrigin 업데이트 (N+1 방지 - 배치 처리)
  // speakerId와 speakerOrigin 조합별로 그룹화
  const updateGroups: Map<string, string[]> = new Map()

  for (const classification of diarizationResult.segments) {
    const dbSegment = dbSegments[classification.segmentIndex]
    if (!dbSegment) continue

    const speakerId = speakerMap[classification.speakerLabel]
    if (!speakerId) continue

    const groupKey = `${speakerId}:${classification.speakerOrigin}`
    const group = updateGroups.get(groupKey) || []
    group.push(dbSegment.id)
    updateGroups.set(groupKey, group)
  }

  // 그룹별로 일괄 업데이트 (N개의 개별 쿼리 대신 그룹 수만큼의 쿼리)
  const updatePromises = Array.from(updateGroups.entries()).map(
    ([groupKey, segmentIds]) => {
      const [speakerId, speakerOrigin] = groupKey.split(':')
      return prisma.transcriptSegment.updateMany({
        where: { id: { in: segmentIds } },
        data: {
          speakerId,
          speakerOrigin: speakerOrigin as 'SOUTH_KOREAN' | 'NORTH_KOREAN' | 'UNKNOWN',
        },
      })
    }
  )

  await Promise.all(updatePromises)
}
