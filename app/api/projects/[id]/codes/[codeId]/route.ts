import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import * as Sentry from '@sentry/nextjs'

// 코드 수정 스키마
const UpdateCodeSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  level: z.enum(['OPEN', 'AXIAL', 'SELECTIVE']).optional(),
  parentId: z.string().nullable().optional(),
})

// GET: 특정 코드 조회
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; codeId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: projectId, codeId } = await params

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

    // 코드 조회
    const code = await prisma.code.findFirst({
      where: {
        id: codeId,
        projectId,
        deletedAt: null,
      },
      include: {
        parent: {
          select: { id: true, name: true, level: true },
        },
        children: {
          where: { deletedAt: null },
          select: { id: true, name: true, level: true, color: true },
        },
        _count: {
          select: {
            codeApplications: {
              where: { action: 'APPLY' },
            },
          },
        },
      },
    })

    if (!code) {
      return NextResponse.json({ error: 'Code not found' }, { status: 404 })
    }

    return NextResponse.json({
      data: {
        id: code.id,
        name: code.name,
        description: code.description,
        color: code.color,
        level: code.level,
        parentId: code.parentId,
        parent: code.parent,
        children: code.children,
        applicationCount: code._count.codeApplications,
        isAiSuggested: code.isAiSuggested,
        createdAt: code.createdAt.toISOString(),
        updatedAt: code.updatedAt.toISOString(),
      },
    })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PATCH: 코드 수정
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; codeId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: projectId, codeId } = await params
    const body = await req.json()

    const parsed = UpdateCodeSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    // 프로젝트 권한 확인 (OWNER 또는 RESEARCHER만 수정 가능)
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        deletedAt: null,
        OR: [
          { userId: session.user.id },
          {
            members: {
              some: {
                userId: session.user.id,
                role: { in: ['OWNER', 'RESEARCHER'] },
              },
            },
          },
        ],
      },
    })

    if (!project) {
      return NextResponse.json({ error: 'Project not found or insufficient permissions' }, { status: 404 })
    }

    // 코드 존재 확인
    const existingCode = await prisma.code.findFirst({
      where: {
        id: codeId,
        projectId,
        deletedAt: null,
      },
    })

    if (!existingCode) {
      return NextResponse.json({ error: 'Code not found' }, { status: 404 })
    }

    const { name, description, color, level, parentId } = parsed.data

    // 이름 중복 체크 (변경하는 경우)
    if (name && name !== existingCode.name) {
      const duplicateName = await prisma.code.findFirst({
        where: {
          projectId,
          name,
          deletedAt: null,
          id: { not: codeId },
        },
      })

      if (duplicateName) {
        return NextResponse.json({ error: 'Code with this name already exists' }, { status: 409 })
      }
    }

    // 순환 참조 방지
    if (parentId === codeId) {
      return NextResponse.json({ error: 'Code cannot be its own parent' }, { status: 400 })
    }

    // 코드 업데이트
    const updatedCode = await prisma.code.update({
      where: { id: codeId },
      data: {
        ...(name && { name }),
        ...(description !== undefined && { description }),
        ...(color && { color }),
        ...(level && { level }),
        ...(parentId !== undefined && { parentId }),
      },
    })

    return NextResponse.json({
      data: {
        id: updatedCode.id,
        name: updatedCode.name,
        description: updatedCode.description,
        color: updatedCode.color,
        level: updatedCode.level,
        parentId: updatedCode.parentId,
        updatedAt: updatedCode.updatedAt.toISOString(),
      },
    })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE: 코드 소프트 삭제
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; codeId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: projectId, codeId } = await params

    // 프로젝트 권한 확인 (OWNER만 삭제 가능)
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        deletedAt: null,
        OR: [
          { userId: session.user.id },
          {
            members: {
              some: {
                userId: session.user.id,
                role: 'OWNER',
              },
            },
          },
        ],
      },
    })

    if (!project) {
      return NextResponse.json({ error: 'Project not found or insufficient permissions' }, { status: 404 })
    }

    // 코드 존재 확인
    const code = await prisma.code.findFirst({
      where: {
        id: codeId,
        projectId,
        deletedAt: null,
      },
      include: {
        children: {
          where: { deletedAt: null },
          select: { id: true },
        },
      },
    })

    if (!code) {
      return NextResponse.json({ error: 'Code not found' }, { status: 404 })
    }

    // 자식 코드가 있으면 삭제 불가
    if (code.children.length > 0) {
      return NextResponse.json(
        { error: 'Cannot delete code with children. Delete children first.' },
        { status: 400 }
      )
    }

    // 소프트 삭제
    await prisma.code.update({
      where: { id: codeId },
      data: { deletedAt: new Date() },
    })

    return NextResponse.json({ data: { deleted: true } })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
