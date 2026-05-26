import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const interview = await prisma.interview.findFirst({
    where: {
      id: params.id,
      project: { userId: session.user.id },
    },
    include: {
      speakers: true,
      segments: {
        orderBy: { startTime: 'asc' },
        include: {
          speaker: true,
          codeApplications: {
            include: {
              code: { select: { id: true, name: true, color: true } },
              user: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
  })

  if (!interview) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  return NextResponse.json({ data: interview })
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const interview = await prisma.interview.findFirst({
    where: {
      id: params.id,
      project: { userId: session.user.id },
    },
  })

  if (!interview) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  await prisma.interview.delete({ where: { id: params.id } })
  return NextResponse.json({ success: true })
}
