import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import * as Sentry from '@sentry/nextjs'
import { readFile, stat } from 'fs/promises'
import path from 'path'

// 허용된 MIME 타입
const ALLOWED_MIME_TYPES: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.webm': 'audio/webm',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

// GET: 인증된 파일 접근
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { path: pathSegments } = await params
    const filePath = pathSegments.join('/')

    // 경로 검증 (path traversal 방지)
    if (filePath.includes('..') || filePath.startsWith('/')) {
      return NextResponse.json({ error: 'Invalid path' }, { status: 400 })
    }

    // 업로드 폴더 내 파일만 허용
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads')
    const fullPath = path.join(uploadsDir, filePath)

    // 실제 경로가 uploads 폴더 내에 있는지 확인
    const resolvedPath = path.resolve(fullPath)
    const resolvedUploadsDir = path.resolve(uploadsDir)
    if (!resolvedPath.startsWith(resolvedUploadsDir)) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // 파일 존재 확인
    try {
      await stat(fullPath)
    } catch {
      return NextResponse.json({ error: 'File not found' }, { status: 404 })
    }

    // 파일 경로에서 인터뷰 ID 추출 (예: interviews/{interviewId}/audio.mp3)
    const interviewMatch = filePath.match(/^interviews\/([^/]+)\//)
    if (interviewMatch) {
      const interviewId = interviewMatch[1]

      // 인터뷰 접근 권한 확인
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
        return NextResponse.json({ error: 'Access denied' }, { status: 403 })
      }
    }

    // 파일 확장자 확인
    const ext = path.extname(fullPath).toLowerCase()
    const mimeType = ALLOWED_MIME_TYPES[ext]

    if (!mimeType) {
      return NextResponse.json({ error: 'File type not allowed' }, { status: 403 })
    }

    // 파일 읽기 및 반환
    const fileBuffer = await readFile(fullPath)
    const fileStats = await stat(fullPath)

    return new NextResponse(fileBuffer, {
      headers: {
        'Content-Type': mimeType,
        'Content-Length': fileStats.size.toString(),
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// HEAD: 파일 메타데이터 확인
export async function HEAD(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return new NextResponse(null, { status: 401 })
    }

    const { path: pathSegments } = await params
    const filePath = pathSegments.join('/')

    // 경로 검증
    if (filePath.includes('..') || filePath.startsWith('/')) {
      return new NextResponse(null, { status: 400 })
    }

    const uploadsDir = path.join(process.cwd(), 'public', 'uploads')
    const fullPath = path.join(uploadsDir, filePath)

    const resolvedPath = path.resolve(fullPath)
    const resolvedUploadsDir = path.resolve(uploadsDir)
    if (!resolvedPath.startsWith(resolvedUploadsDir)) {
      return new NextResponse(null, { status: 403 })
    }

    try {
      const fileStats = await stat(fullPath)
      const ext = path.extname(fullPath).toLowerCase()
      const mimeType = ALLOWED_MIME_TYPES[ext] || 'application/octet-stream'

      return new NextResponse(null, {
        headers: {
          'Content-Type': mimeType,
          'Content-Length': fileStats.size.toString(),
        },
      })
    } catch {
      return new NextResponse(null, { status: 404 })
    }
  } catch (error) {
    Sentry.captureException(error)
    return new NextResponse(null, { status: 500 })
  }
}
