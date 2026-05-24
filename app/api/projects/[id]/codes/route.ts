import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import * as Sentry from '@sentry/nextjs'

// 코드 생성 스키마
const CreateCodeSchema = z.object({
  name: z.string().min(1, '코드 이름은 필수입니다').max(100),
  description: z.string().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, '올바른 HEX 색상 형식이 아닙니다').optional(),
  level: z.enum(['OPEN', 'AXIAL', 'SELECTIVE']).optional().default('OPEN'),
  parentId: z.string().optional(),
})

// GET: 프로젝트의 코드 목록 조회
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: projectId } = await params
    const searchParams = req.nextUrl.searchParams
    const level = searchParams.get('level') as 'OPEN' | 'AXIAL' | 'SELECTIVE' | null
    const parentId = searchParams.get('parentId')
    const includeChildren = searchParams.get('includeChildren') === 'true'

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

    // 코드 목록 조회
    const codes = await prisma.code.findMany({
      where: {
        projectId,
        deletedAt: null,
        ...(level && { level }),
        ...(parentId ? { parentId } : parentId === 'null' ? { parentId: null } : {}),
      },
      include: {
        parent: {
          select: { id: true, name: true, level: true },
        },
        ...(includeChildren && {
          children: {
            where: { deletedAt: null },
            select: { id: true, name: true, level: true, color: true },
          },
        }),
        _count: {
          select: {
            codeApplications: {
              where: { action: 'APPLY' },
            },
          },
        },
      },
      orderBy: [{ level: 'asc' }, { name: 'asc' }],
    })

    // 응답 형식 변환
    const formattedCodes = codes.map((code) => ({
      id: code.id,
      name: code.name,
      description: code.description,
      color: code.color,
      level: code.level,
      parentId: code.parentId,
      parent: code.parent,
      children: 'children' in code ? code.children : undefined,
      applicationCount: code._count.codeApplications,
      isAiSuggested: code.isAiSuggested,
      createdAt: code.createdAt.toISOString(),
      updatedAt: code.updatedAt.toISOString(),
    }))

    return NextResponse.json({
      data: formattedCodes,
      total: formattedCodes.length,
    })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST: 새 코드 생성
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: projectId } = await params
    const body = await req.json()

    const parsed = CreateCodeSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    // 프로젝트 권한 확인 (OWNER 또는 RESEARCHER만 코드 생성 가능)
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

    const { name, description, color, level, parentId } = parsed.data

    // 중복 이름 체크
    const existingCode = await prisma.code.findFirst({
      where: {
        projectId,
        name,
        deletedAt: null,
      },
    })

    if (existingCode) {
      return NextResponse.json({ error: 'Code with this name already exists' }, { status: 409 })
    }

    // 부모 코드 존재 확인 (있는 경우)
    if (parentId) {
      const parentCode = await prisma.code.findFirst({
        where: {
          id: parentId,
          projectId,
          deletedAt: null,
        },
      })

      if (!parentCode) {
        return NextResponse.json({ error: 'Parent code not found' }, { status: 404 })
      }
    }

    // 코드 생성
    const code = await prisma.code.create({
      data: {
        name,
        description,
        color,
        level,
        parentId,
        projectId,
      },
    })

    return NextResponse.json({
      data: {
        id: code.id,
        name: code.name,
        description: code.description,
        color: code.color,
        level: code.level,
        parentId: code.parentId,
        createdAt: code.createdAt.toISOString(),
      },
    }, { status: 201 })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
