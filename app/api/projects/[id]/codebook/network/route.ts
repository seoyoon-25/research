import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import * as Sentry from '@sentry/nextjs'

export interface NetworkNode {
  id: string
  name: string
  level: 'OPEN' | 'AXIAL' | 'SELECTIVE'
  frequency: number // 코드 적용 횟수
  parentId: string | null
}

export interface NetworkEdge {
  source: string // codeAId
  target: string // codeBId
  weight: number // 공출현 횟수
}

export interface NetworkData {
  nodes: NetworkNode[]
  edges: NetworkEdge[]
}

// GET: 코드북 네트워크 그래프 데이터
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
    // 최소 빈도 필터 (선택적) - 적용 횟수가 이 값 이상인 코드만 포함
    const minFrequency = parseInt(searchParams.get('minFrequency') || '0', 10)
    // 최소 공출현 필터 (선택적) - 공출현 횟수가 이 값 이상인 엣지만 포함
    const minCoOccurrence = parseInt(searchParams.get('minCoOccurrence') || '0', 10)
    // 코드 레벨 필터 (선택적)
    const level = searchParams.get('level') as 'OPEN' | 'AXIAL' | 'SELECTIVE' | null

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

    // 코드 목록 + 적용 횟수 조회
    const codes = await prisma.code.findMany({
      where: {
        projectId,
        deletedAt: null,
        ...(level && { level }),
      },
      include: {
        _count: {
          select: { codeApplications: { where: { action: 'APPLY' } } },
        },
      },
    })

    // 공출현 데이터 조회
    const coOccurrences = await prisma.codeCoOccurrence.findMany({
      where: { projectId },
    })

    // 노드 데이터 구성 (최소 빈도 필터 적용)
    const allNodes: NetworkNode[] = codes.map((code) => ({
      id: code.id,
      name: code.name,
      level: code.level,
      frequency: code._count.codeApplications,
      parentId: code.parentId,
    }))

    const nodes = allNodes.filter((node) => node.frequency >= minFrequency)
    const validCodeIds = new Set(nodes.map((n) => n.id))

    // 엣지 데이터 구성 (삭제된 코드 및 최소 공출현 필터 적용)
    const edges: NetworkEdge[] = coOccurrences
      .filter(
        (co) =>
          validCodeIds.has(co.codeAId) &&
          validCodeIds.has(co.codeBId) &&
          co.count >= minCoOccurrence
      )
      .map((co) => ({
        source: co.codeAId,
        target: co.codeBId,
        weight: co.count,
      }))

    return NextResponse.json({
      data: { nodes, edges } as NetworkData,
      meta: {
        totalCodes: codes.length,
        filteredCodes: nodes.length,
        totalEdges: coOccurrences.length,
        filteredEdges: edges.length,
      },
    })
  } catch (error) {
    Sentry.captureException(error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
