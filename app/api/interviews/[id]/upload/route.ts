import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { parseClovaNote, extractSpeakerLabels, toSpeakerDbLabel } from '@/lib/clova-parser'
import * as Sentry from '@sentry/nextjs'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'

// 파일 크기 제한
const MAX_AUDIO_SIZE = 500 * 1024 * 1024 // 500MB
const MAX_TRANSCRIPT_SIZE = 10 * 1024 * 1024 // 10MB

// 허용 파일 타입
const AUDIO_MIME_TYPES = [
  'audio/mpeg', // mp3
  'audio/wav',
  'audio/mp4', // m4a
  'audio/x-m4a',
  'audio/webm',
]

const TRANSCRIPT_MIME_TYPES = [
  'text/plain', // txt
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // docx
]

// 파일 타입 판별
function getFileType(mimeType: string): 'audio' | 'transcript' | null {
  if (AUDIO_MIME_TYPES.includes(mimeType)) return 'audio'
  if (TRANSCRIPT_MIME_TYPES.includes(mimeType)) return 'transcript'
  return null
}

// POST: 파일 업로드 (음성 파일 또는 클로바노트 txt/docx)
export async function POST(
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
      include: { project: true },
    })

    if (!interview) {
      return NextResponse.json({ error: 'Interview not found' }, { status: 404 })
    }

    // FormData 파싱
    const formData = await req.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    const fileType = getFileType(file.type)
    if (!fileType) {
      return NextResponse.json(
        { error: `Unsupported file type: ${file.type}` },
        { status: 400 }
      )
    }

    // 파일 크기 확인
    const maxSize = fileType === 'audio' ? MAX_AUDIO_SIZE : MAX_TRANSCRIPT_SIZE
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: `File too large. Max size: ${maxSize / 1024 / 1024}MB` },
        { status: 400 }
      )
    }

    // 저장 경로 생성
    const uploadDir = path.join(process.cwd(), 'uploads', interview.projectId, interviewId)
    await mkdir(uploadDir, { recursive: true })

    const ext = file.name.split('.').pop()?.toLowerCase() || 'bin'
    const fileName = `${fileType}_${Date.now()}.${ext}`
    const filePath = path.join(uploadDir, fileName)

    // 파일 저장
    const buffer = Buffer.from(await file.arrayBuffer())
    await writeFile(filePath, buffer)

    // 상대 경로
    const relativePath = `/uploads/${interview.projectId}/${interviewId}/${fileName}`

    // 파일 타입에 따른 처리
    if (fileType === 'audio') {
      return handleAudioUpload(interviewId, interview.projectId, relativePath, session.user.id)
    } else {
      return handleTranscriptUpload(interviewId, relativePath, buffer, ext)
    }
  } catch (error) {
    Sentry.captureException(error)
    console.error('Upload error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * 음성 파일 업로드 처리
 * - audioUrl 저장
 * - status를 PENDING으로 유지
 * - Job 생성 후 202 반환
 */
async function handleAudioUpload(
  interviewId: string,
  projectId: string,
  audioPath: string,
  userId: string
) {
  // audioUrl 업데이트
  await prisma.interview.update({
    where: { id: interviewId },
    data: {
      audioUrl: audioPath,
      status: 'PENDING',
    },
  })

  // 중복 Job 확인
  const existingJob = await prisma.job.findFirst({
    where: {
      type: 'TRANSCRIBE',
      interviewId,
      status: { in: ['PENDING', 'PROCESSING'] },
    },
  })

  if (existingJob) {
    return NextResponse.json(
      {
        data: {
          type: 'audio',
          path: audioPath,
          jobId: existingJob.id,
          message: 'Audio uploaded. Transcription job already exists.',
        },
      },
      { status: 202 }
    )
  }

  // 새 Job 생성
  const job = await prisma.job.create({
    data: {
      type: 'TRANSCRIBE',
      status: 'PENDING',
      projectId,
      interviewId,
      userId,
      payload: {
        audioPath,
        interviewId,
      },
    },
  })

  return NextResponse.json(
    {
      data: {
        type: 'audio',
        path: audioPath,
        jobId: job.id,
        message: 'Audio uploaded. Transcription job created.',
      },
    },
    { status: 202 }
  )
}

/**
 * 전사본 파일 업로드 처리 (클로바노트 txt/docx)
 * - 파싱 후 Speaker, TranscriptSegment 생성
 * - status를 DONE으로 업데이트
 */
async function handleTranscriptUpload(
  interviewId: string,
  transcriptPath: string,
  buffer: Buffer,
  ext: string
) {
  // status를 PROCESSING으로 변경
  await prisma.interview.update({
    where: { id: interviewId },
    data: { status: 'PROCESSING' },
  })

  try {
    // 텍스트 추출
    let text: string

    if (ext === 'txt') {
      text = buffer.toString('utf-8')
    } else if (ext === 'docx') {
      const mammoth = await import('mammoth')
      const result = await mammoth.extractRawText({ buffer })
      text = result.value
    } else {
      throw new Error('Unsupported transcript format')
    }

    // 클로바노트 파싱
    const parsedSegments = parseClovaNote(text)

    if (parsedSegments.length === 0) {
      await prisma.interview.update({
        where: { id: interviewId },
        data: { status: 'FAILED' },
      })

      return NextResponse.json(
        { error: 'No segments found in transcript. Check file format.' },
        { status: 400 }
      )
    }

    // 기존 세그먼트/화자 삭제 (재업로드 시)
    await prisma.transcriptSegment.deleteMany({ where: { interviewId } })
    await prisma.speaker.deleteMany({ where: { interviewId } })

    // 화자 생성
    const speakerLabels = extractSpeakerLabels(parsedSegments)
    const speakerMap: Record<string, string> = {}

    for (const label of speakerLabels) {
      const dbLabel = toSpeakerDbLabel(label)
      const speaker = await prisma.speaker.create({
        data: {
          name: label,
          label: dbLabel,
          interviewId,
        },
      })
      speakerMap[label] = speaker.id
    }

    // 세그먼트 생성
    const segmentData = parsedSegments.map((seg, index) => ({
      text: seg.text,
      startTime: seg.startTime,
      endTime: parsedSegments[index + 1]?.startTime ?? seg.startTime + 30,
      speakerId: speakerMap[seg.speakerLabel],
      interviewId,
      isAiSuggested: false,
    }))

    const createdSegments = await prisma.transcriptSegment.createManyAndReturn({
      data: segmentData,
    })

    // status를 DONE으로 업데이트
    await prisma.interview.update({
      where: { id: interviewId },
      data: { status: 'DONE' },
    })

    return NextResponse.json({
      data: {
        type: 'transcript',
        path: transcriptPath,
        speakersCreated: speakerLabels.length,
        segmentsCreated: createdSegments.length,
        message: 'Transcript parsed and segments created.',
      },
    })
  } catch (error) {
    // 파싱 실패 시 status를 FAILED로 변경
    await prisma.interview.update({
      where: { id: interviewId },
      data: { status: 'FAILED' },
    })

    throw error
  }
}
