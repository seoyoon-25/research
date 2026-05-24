/**
 * OpenAI Whisper API 래퍼
 * - 25MB 초과 파일 청크 분할 처리
 * - 한국어 전사 최적화
 */

import OpenAI from 'openai'
import { createReadStream, statSync } from 'fs'
import { writeFile, unlink, mkdir } from 'fs/promises'
import path from 'path'
import ffmpeg from 'fluent-ffmpeg'
import { getOpenAiApiKey } from '@/lib/env'

// 25MB 제한 (Whisper API 제한)
const MAX_FILE_SIZE = 25 * 1024 * 1024
// 청크당 10분 (600초)
const CHUNK_DURATION_SECONDS = 600

export interface WhisperSegment {
  text: string
  start: number
  end: number
}

export interface WhisperResult {
  segments: WhisperSegment[]
  language: string
  duration: number
}

// 지연 초기화로 빌드 시 API 키 없어도 에러 방지
let openai: OpenAI | null = null

function getOpenAI(): OpenAI {
  if (!openai) {
    const apiKey = getOpenAiApiKey()
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY가 설정되지 않았습니다')
    }
    openai = new OpenAI({ apiKey })
  }
  return openai
}

/**
 * 오디오 파일 전사
 * @param audioPath 오디오 파일 경로 (절대 경로 또는 상대 경로)
 * @returns 전사 결과
 */
export async function transcribeAudio(audioPath: string): Promise<WhisperResult> {
  // 절대 경로로 변환
  const absolutePath = audioPath.startsWith('/')
    ? path.join(process.cwd(), audioPath)
    : audioPath

  const stats = statSync(absolutePath)
  const fileSize = stats.size

  if (fileSize <= MAX_FILE_SIZE) {
    // 25MB 이하: 직접 전사
    return transcribeSingleFile(absolutePath)
  } else {
    // 25MB 초과: 청크 분할 후 전사
    return transcribeChunkedFile(absolutePath)
  }
}

/**
 * 단일 파일 전사 (25MB 이하)
 */
async function transcribeSingleFile(filePath: string): Promise<WhisperResult> {
  const response = await getOpenAI().audio.transcriptions.create({
    file: createReadStream(filePath),
    model: 'whisper-1',
    language: 'ko',
    response_format: 'verbose_json',
    timestamp_granularities: ['segment'],
  })

  const segments: WhisperSegment[] = (response.segments || []).map((seg) => ({
    text: seg.text.trim(),
    start: seg.start,
    end: seg.end,
  }))

  return {
    segments,
    language: response.language || 'ko',
    duration: response.duration || 0,
  }
}

/**
 * 청크 분할 전사 (25MB 초과)
 */
async function transcribeChunkedFile(filePath: string): Promise<WhisperResult> {
  const tempDir = path.join(process.cwd(), 'tmp', `whisper_${Date.now()}`)
  await mkdir(tempDir, { recursive: true })

  try {
    // 오디오 길이 확인
    const duration = await getAudioDuration(filePath)
    const chunkCount = Math.ceil(duration / CHUNK_DURATION_SECONDS)

    // 청크 분할
    const chunkPaths: string[] = []
    for (let i = 0; i < chunkCount; i++) {
      const startTime = i * CHUNK_DURATION_SECONDS
      const chunkPath = path.join(tempDir, `chunk_${i}.mp3`)

      await splitAudio(filePath, chunkPath, startTime, CHUNK_DURATION_SECONDS)
      chunkPaths.push(chunkPath)
    }

    // 각 청크 전사
    const allSegments: WhisperSegment[] = []
    let totalDuration = 0

    for (let i = 0; i < chunkPaths.length; i++) {
      const chunkPath = chunkPaths[i]
      const offsetSeconds = i * CHUNK_DURATION_SECONDS

      const result = await transcribeSingleFile(chunkPath)

      // 시간 오프셋 적용
      const offsetSegments = result.segments.map((seg) => ({
        text: seg.text,
        start: seg.start + offsetSeconds,
        end: seg.end + offsetSeconds,
      }))

      allSegments.push(...offsetSegments)
      totalDuration = Math.max(totalDuration, offsetSeconds + result.duration)
    }

    return {
      segments: allSegments,
      language: 'ko',
      duration: totalDuration,
    }
  } finally {
    // 임시 파일 정리
    await cleanupTempDir(tempDir)
  }
}

/**
 * 오디오 길이 확인 (초)
 */
function getAudioDuration(filePath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) {
        reject(err)
      } else {
        resolve(metadata.format.duration || 0)
      }
    })
  })
}

/**
 * 오디오 분할
 */
function splitAudio(
  inputPath: string,
  outputPath: string,
  startTime: number,
  duration: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .setStartTime(startTime)
      .setDuration(duration)
      .output(outputPath)
      .audioCodec('libmp3lame')
      .audioBitrate('128k')
      .on('end', () => resolve())
      .on('error', (err) => reject(err))
      .run()
  })
}

/**
 * 임시 디렉토리 정리
 */
async function cleanupTempDir(dirPath: string): Promise<void> {
  try {
    const { readdir, rm } = await import('fs/promises')
    const files = await readdir(dirPath)

    for (const file of files) {
      await unlink(path.join(dirPath, file))
    }

    await rm(dirPath, { recursive: true })
  } catch {
    // 정리 실패해도 무시
  }
}

/**
 * 오디오 파일을 Buffer로 읽어서 전사 (업로드된 파일용)
 */
export async function transcribeBuffer(
  buffer: Buffer,
  filename: string
): Promise<WhisperResult> {
  const tempDir = path.join(process.cwd(), 'tmp')
  await mkdir(tempDir, { recursive: true })

  const tempPath = path.join(tempDir, `upload_${Date.now()}_${filename}`)

  try {
    await writeFile(tempPath, buffer)
    return await transcribeAudio(tempPath)
  } finally {
    try {
      await unlink(tempPath)
    } catch {
      // 정리 실패해도 무시
    }
  }
}
