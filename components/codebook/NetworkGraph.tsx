'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import * as d3 from 'd3'
import { X, Clock, User, FileText, Loader2 } from 'lucide-react'
import { formatTime, cn } from '@/lib/utils'

// 색상 상수
const LEVEL_COLORS = {
  OPEN: '#1D9E75',
  AXIAL: '#534AB7',
  SELECTIVE: '#D85A30',
} as const

// 타입 정의
interface NetworkNode {
  id: string
  name: string
  level: 'OPEN' | 'AXIAL' | 'SELECTIVE'
  frequency: number
  parentId: string | null
  // D3 시뮬레이션에서 추가되는 속성
  x?: number
  y?: number
  fx?: number | null
  fy?: number | null
}

interface NetworkEdge {
  source: string | NetworkNode
  target: string | NetworkNode
  weight: number
}

interface Quote {
  id: string
  text: string
  startTime: number
  endTime: number
  interviewTitle: string
  interviewId: string
  speakerName: string | null
  appliedAt: string
  appliedBy: {
    id: string
    name: string | null
  }
}

interface SelectedCodeData {
  code: {
    id: string
    name: string
    level: string
    description: string | null
  }
  quotes: Quote[]
  total: number
}

interface NetworkGraphProps {
  projectId: string
  width?: number
  height?: number
  onQuoteClick?: (interviewId: string, startTime: number) => void
}

export default function NetworkGraph({
  projectId,
  width = 800,
  height = 600,
  onQuoteClick,
}: NetworkGraphProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const [nodes, setNodes] = useState<NetworkNode[]>([])
  const [edges, setEdges] = useState<NetworkEdge[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // 사이드패널 상태
  const [selectedCode, setSelectedCode] = useState<SelectedCodeData | null>(null)
  const [loadingQuotes, setLoadingQuotes] = useState(false)

  // 네트워크 데이터 로드
  useEffect(() => {
    async function fetchNetwork() {
      setLoading(true)
      setError(null)

      try {
        const res = await fetch(`/api/projects/${projectId}/codebook/network`)
        if (!res.ok) throw new Error('네트워크 데이터를 불러오는데 실패했습니다')

        const json = await res.json()
        setNodes(json.data.nodes || [])
        setEdges(json.data.edges || [])
      } catch (err) {
        setError(err instanceof Error ? err.message : '오류가 발생했습니다')
      } finally {
        setLoading(false)
      }
    }

    fetchNetwork()
  }, [projectId])

  // 노드 클릭 시 인용구 로드
  const handleNodeClick = useCallback(
    async (nodeId: string) => {
      setLoadingQuotes(true)

      try {
        const res = await fetch(
          `/api/projects/${projectId}/codebook/codes/${nodeId}/quotes`
        )
        if (!res.ok) throw new Error('인용구를 불러오는데 실패했습니다')

        const json = await res.json()
        setSelectedCode(json.data)
      } catch (err) {
        console.error('Failed to fetch quotes:', err)
      } finally {
        setLoadingQuotes(false)
      }
    },
    [projectId]
  )

  // D3 시뮬레이션
  useEffect(() => {
    if (loading || !svgRef.current || nodes.length === 0) return

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    // 줌 설정
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 3])
      .on('zoom', (event) => {
        container.attr('transform', event.transform)
      })

    svg.call(zoom)

    // 컨테이너 그룹
    const container = svg.append('g')

    // 노드 크기 스케일 (빈도 기반)
    const maxFrequency = Math.max(...nodes.map((n) => n.frequency), 1)
    const nodeScale = d3
      .scaleSqrt()
      .domain([0, maxFrequency])
      .range([8, 40])

    // 엣지 굵기 스케일
    const maxWeight = Math.max(...edges.map((e) => e.weight), 1)
    const edgeScale = d3
      .scaleLinear()
      .domain([1, maxWeight])
      .range([1, 8])

    // 시뮬레이션 설정
    const simulation = d3
      .forceSimulation<NetworkNode>(nodes)
      .force(
        'link',
        d3
          .forceLink<NetworkNode, NetworkEdge>(edges)
          .id((d) => d.id)
          .distance(100)
          .strength(0.5)
      )
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide<NetworkNode>().radius((d) => nodeScale(d.frequency) + 10))

    // 엣지 그리기
    const link = container
      .append('g')
      .attr('class', 'links')
      .selectAll('line')
      .data(edges)
      .join('line')
      .attr('stroke', '#999')
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', (d) => edgeScale(d.weight))

    // 드래그 핸들러
    const dragHandler = d3
      .drag<SVGGElement, NetworkNode>()
      .on('start', (event, d) => {
        if (!event.active) simulation.alphaTarget(0.3).restart()
        d.fx = d.x
        d.fy = d.y
      })
      .on('drag', (event, d) => {
        d.fx = event.x
        d.fy = event.y
      })
      .on('end', (event, d) => {
        if (!event.active) simulation.alphaTarget(0)
        d.fx = null
        d.fy = null
      })

    // 노드 그룹
    const node = container
      .append('g')
      .attr('class', 'nodes')
      .selectAll<SVGGElement, NetworkNode>('g')
      .data(nodes)
      .join('g')
      .attr('cursor', 'pointer')
      .on('click', (event, d) => {
        event.stopPropagation()
        handleNodeClick(d.id)
      })

    // 드래그 적용
    node.call(dragHandler)

    // 노드 원
    node
      .append('circle')
      .attr('r', (d) => nodeScale(d.frequency))
      .attr('fill', (d) => LEVEL_COLORS[d.level])
      .attr('stroke', '#fff')
      .attr('stroke-width', 2)
      .attr('opacity', 0.9)

    // 노드 라벨
    node
      .append('text')
      .text((d) => (d.name.length > 10 ? d.name.slice(0, 10) + '...' : d.name))
      .attr('text-anchor', 'middle')
      .attr('dy', (d) => nodeScale(d.frequency) + 14)
      .attr('font-size', '11px')
      .attr('fill', '#374151')
      .attr('pointer-events', 'none')

    // 호버 효과
    node
      .on('mouseenter', function (event, d) {
        d3.select(this)
          .select('circle')
          .transition()
          .duration(150)
          .attr('stroke', LEVEL_COLORS[d.level])
          .attr('stroke-width', 4)
      })
      .on('mouseleave', function () {
        d3.select(this)
          .select('circle')
          .transition()
          .duration(150)
          .attr('stroke', '#fff')
          .attr('stroke-width', 2)
      })

    // 시뮬레이션 업데이트
    simulation.on('tick', () => {
      link
        .attr('x1', (d) => (d.source as NetworkNode).x || 0)
        .attr('y1', (d) => (d.source as NetworkNode).y || 0)
        .attr('x2', (d) => (d.target as NetworkNode).x || 0)
        .attr('y2', (d) => (d.target as NetworkNode).y || 0)

      node.attr('transform', (d) => `translate(${d.x || 0},${d.y || 0})`)
    })

    // 클릭으로 선택 해제
    svg.on('click', () => {
      setSelectedCode(null)
    })

    return () => {
      simulation.stop()
    }
  }, [nodes, edges, loading, width, height, handleNodeClick])

  // 사이드패널 닫기
  const closeSidepanel = useCallback(() => {
    setSelectedCode(null)
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-red-600">{error}</p>
      </div>
    )
  }

  if (nodes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-gray-400">
        <FileText className="w-12 h-12 mb-4" />
        <p>코드가 없습니다</p>
        <p className="text-sm mt-1">코드를 추가하면 네트워크 그래프가 표시됩니다</p>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="relative flex">
      {/* 그래프 영역 */}
      <div className={cn('flex-1 transition-all', selectedCode && 'pr-80')}>
        {/* 범례 */}
        <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-sm rounded-lg p-3 shadow-sm z-10">
          <p className="text-xs font-medium text-gray-700 mb-2">코드 레벨</p>
          <div className="space-y-1.5">
            {Object.entries(LEVEL_COLORS).map(([level, color]) => (
              <div key={level} className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <span className="text-xs text-gray-600">
                  {level === 'OPEN' && '개방 코딩'}
                  {level === 'AXIAL' && '축 코딩'}
                  {level === 'SELECTIVE' && '선택 코딩'}
                </span>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-gray-400 mt-2">
            노드 크기 = 코드 사용 빈도
          </p>
        </div>

        {/* SVG */}
        <svg
          ref={svgRef}
          width={width}
          height={height}
          className="bg-gray-50 rounded-lg"
        />
      </div>

      {/* 인용구 사이드패널 */}
      {selectedCode && (
        <div className="absolute right-0 top-0 bottom-0 w-80 bg-white border-l border-gray-200 shadow-lg overflow-hidden flex flex-col">
          {/* 헤더 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
            <div>
              <h3 className="font-semibold text-gray-900">{selectedCode.code.name}</h3>
              <p className="text-xs text-gray-500">
                {selectedCode.total}개 인용구
              </p>
            </div>
            <button
              onClick={closeSidepanel}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="w-4 h-4 text-gray-500" />
            </button>
          </div>

          {/* 코드 설명 */}
          {selectedCode.code.description && (
            <div className="px-4 py-2 bg-gray-50 border-b border-gray-100">
              <p className="text-sm text-gray-600">{selectedCode.code.description}</p>
            </div>
          )}

          {/* 인용구 목록 */}
          <div className="flex-1 overflow-y-auto">
            {loadingQuotes ? (
              <div className="flex items-center justify-center h-32">
                <Loader2 className="w-6 h-6 text-teal-600 animate-spin" />
              </div>
            ) : selectedCode.quotes.length === 0 ? (
              <div className="flex items-center justify-center h-32 text-gray-400 text-sm">
                인용구가 없습니다
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {selectedCode.quotes.map((quote) => (
                  <div
                    key={quote.id}
                    className="p-4 hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => onQuoteClick?.(quote.interviewId, quote.startTime)}
                  >
                    {/* 인용문 */}
                    <p className="text-sm text-gray-800 leading-relaxed mb-2">
                      &ldquo;{quote.text.length > 150
                        ? quote.text.slice(0, 150) + '...'
                        : quote.text}&rdquo;
                    </p>

                    {/* 메타 정보 */}
                    <div className="flex items-center gap-3 text-xs text-gray-500">
                      <span className="flex items-center gap-1">
                        <FileText className="w-3 h-3" />
                        {quote.interviewTitle}
                      </span>
                      {quote.speakerName && (
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {quote.speakerName}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatTime(quote.startTime)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
