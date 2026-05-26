import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string; videoId: string } }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const video = await prisma.youtubeVideo.findFirst({
    where: { id: params.videoId, projectId: params.id },
    include: {
      comments: {
        orderBy: { createdAt: 'asc' },
      },
    },
  })

  if (!video) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  return NextResponse.json({ data: video })
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string; videoId: string } }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const video = await prisma.youtubeVideo.findFirst({
    where: { id: params.videoId, projectId: params.id, project: { userId: session.user.id } },
  })

  if (!video) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  await prisma.youtubeVideo.delete({ where: { id: params.videoId } })
  return NextResponse.json({ success: true })
}
