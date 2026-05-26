import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { exec } from 'child_process'
import { promisify } from 'util'
import path from 'path'
import fs from 'fs/promises'
import os from 'os'

const execAsync = promisify(exec)

function extractYoutubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&?/\s]{11})/,
    /^([a-zA-Z0-9_-]{11})$/,
  ]
  for (const pattern of patterns) {
    const match = url.match(pattern)
    if (match) return match[1]
  }
  return null
}

function parseVTT(vtt: string): Array<{ text: string; startTime: number; endTime: number }> {
  const segments: Array<{ text: string; startTime: number; endTime: number }> = []
  const timePattern = /(\d{2}):(\d{2}):(\d{2})\.(\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})\.(\d{3})/

  const lines = vtt.split('\n')
  let i = 0
  while (i < lines.length) {
    const match = lines[i].match(timePattern)
    if (match) {
      const startTime =
        parseInt(match[1]) * 3600 + parseInt(match[2]) * 60 + parseInt(match[3]) + parseInt(match[4]) / 1000
      const endTime =
        parseInt(match[5]) * 3600 + parseInt(match[6]) * 60 + parseInt(match[7]) + parseInt(match[8]) / 1000
      i++
      const textLines: string[] = []
      while (i < lines.length && lines[i].trim() !== '') {
        const cleaned = lines[i].replace(/<[^>]+>/g, '').trim()
        if (cleaned) textLines.push(cleaned)
        i++
      }
      if (textLines.length > 0) {
        const text = textLines.join(' ')
        const last = segments[segments.length - 1]
        if (!last || last.text !== text) {
          segments.push({ text, startTime, endTime })
        }
      }
    } else {
      i++
    }
  }
  return segments
}

async function fetchYoutubeData(videoId: string): Promise<{
  title: string
  channelName: string
  thumbnail: string
  captions: Array<{ text: string; startTime: number; endTime: number }>
}> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'yt-'))
  const outputBase = path.join(tmpDir, 'sub')

  try {
    // 메타 정보
    const { stdout: metaJson } = await execAsync(
      `yt-dlp --dump-json --no-playlist "https://www.youtube.com/watch?v=${videoId}" 2>/dev/null || echo '{}'`,
      { timeout: 30000 }
    )
    let meta: { title?: string; channel?: string; uploader?: string; thumbnail?: string } = {}
    try { meta = JSON.parse(metaJson) } catch {}

    // 자막 다운로드
    let subFile: string | null = null
    for (const lang of ['ko', 'en']) {
      try {
        await execAsync(
          `yt-dlp --write-sub --write-auto-sub --sub-lang "${lang}" --sub-format vtt --skip-download -o "${outputBase}" "https://www.youtube.com/watch?v=${videoId}" 2>/dev/null`,
          { timeout: 30000 }
        )
        const files = await fs.readdir(tmpDir)
        const found = files.find((f) => f.endsWith('.vtt'))
        if (found) {
          subFile = path.join(tmpDir, found)
          break
        }
      } catch {}
    }

    let captions: Array<{ text: string; startTime: number; endTime: number }> = []
    if (subFile) {
      const vtt = await fs.readFile(subFile, 'utf-8')
      captions = parseVTT(vtt)
    }

    return {
      title: meta.title || `YouTube 영상 ${videoId}`,
      channelName: meta.channel || meta.uploader || '알 수 없음',
      thumbnail: meta.thumbnail || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      captions,
    }
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true })
  }
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const project = await prisma.project.findFirst({
    where: { id: params.id, userId: session.user.id },
  })
  if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const videos = await prisma.youtubeVideo.findMany({
    where: { projectId: params.id },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { comments: true } } },
  })

  return NextResponse.json({ data: videos })
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const project = await prisma.project.findFirst({
    where: { id: params.id, userId: session.user.id },
  })
  if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = await req.json()
  const { url } = body

  if (!url) return NextResponse.json({ error: 'URL required' }, { status: 400 })

  const videoId = extractYoutubeId(url)
  if (!videoId) return NextResponse.json({ error: '유효하지 않은 YouTube URL입니다' }, { status: 400 })

  const existing = await prisma.youtubeVideo.findFirst({
    where: { projectId: params.id, youtubeId: videoId },
  })
  if (existing) {
    return NextResponse.json({ error: '이미 추가된 영상입니다', data: existing }, { status: 409 })
  }

  try {
    const { title, channelName, thumbnail, captions } = await fetchYoutubeData(videoId)

    const video = await prisma.$transaction(async (tx) => {
      const vid = await tx.youtubeVideo.create({
        data: { youtubeId: videoId, title, channelName, thumbnail, projectId: params.id },
      })

      if (captions.length > 0) {
        // Comment 모델에 자막 저장 (text + sentiment 필드만 있음)
        await tx.comment.createMany({
          data: captions.map((cap) => ({
            videoId: vid.id,
            text: `[${formatTime(cap.startTime)}-${formatTime(cap.endTime)}] ${cap.text}`,
            likes: 0,
            sentiment: 'caption',
          })),
        })
      }

      return vid
    })

    return NextResponse.json({ data: video, captionCount: captions.length }, { status: 201 })
  } catch (error) {
    console.error('YouTube import error:', error)
    return NextResponse.json({ error: '영상 정보를 가져오는 데 실패했습니다.' }, { status: 500 })
  }
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}
