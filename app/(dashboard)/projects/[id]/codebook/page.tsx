'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import {
  ArrowLeft,
  Network,
  List,
  ChevronRight,
  Tag,
  Hash,
  Circle,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// D3 그래프는 CSR 전용이므로 dynamic import
const NetworkGraph = dynamic(() => import('@/components/codebook/NetworkGraph'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full">
      <div className="animate-spin w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full" />
    </div>
  ),
})

interface Code {
  id: string
  name: string
  description: string | null
  color: string | null
  level: 'OPEN' | 'AXIAL' | 'SELECTIVE'
  isAiSuggested: boolean
  parentId: string | null
  _count?: { codeApplications: number }
}

interface NetworkData {
  nodes: Array<{ id: string; name: string; count: number; level: string }>
  links: Array<{ source: string; target: string; value: number }>
}

type ViewMode = 'network' | 'list'

const LEVEL_COLORS = {
  OPEN: { bg: 'bg-blue-100', text: 'text-blue-700', label: '개방 코딩' },
  AXIAL: { bg: 'bg-purple-100', text: 'text-purple-700', label: '축 코딩' },
  SELECTIVE: { bg: 'bg-amber-100', text: 'text-amber-700', label: '선택 코딩' },
}

export default function CodebookPage({ params }: { params: { id: string } }) {
  const projectId = params.id
  const [codes, setCodes] = useState<Code[]>([])
  const [networkData, setNetworkData] = useState<NetworkData | null>(null)
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<ViewMode>('network')

  useEffect(() => {
    fetchData()
  }, [projectId])

  async function fetchData() {
    setLoading(true)
    try {
      const [codesRes, networkRes] = await Promise.all([
        fetch(`/api/projects/${projectId}/codes`),
        fetch(`/api/projects/${projectId}/codebook/network`),
      ])

      if (codesRes.ok) {
        const json = await codesRes.json()
        setCodes(json.data || [])
      }

      if (networkRes.ok) {
        const json = await networkRes.json()
        setNetworkData(json.data)
      }
    } catch (error) {
      console.error('Failed to fetch codebook:', error)
    } finally {
      setLoading(false)
    }
  }

  const levelGroups = {
    OPEN: codes.filter((c) => c.level === 'OPEN'),
    AXIAL: codes.filter((c) => c.level === 'AXIAL'),
    SELECTIVE: codes.filter((c) => c.level === 'SELECTIVE'),
  }

  const totalApplications = codes.reduce((sum, c) => sum + (c._count?.codeApplications || 0), 0)

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* 헤더 */}
      <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <Link
            href={`/projects/${projectId}`}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </Link>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Link href="/projects" className="hover:text-gray-700">프로젝트</Link>
            <ChevronRight className="w-4 h-4" />
            <span className="text-gray-900 font-medium">코드북</span>
          </div>
        </div>

        {/* 뷰 전환 */}
        <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => setViewMode('network')}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md transition-all',
              viewMode === 'network'
                ? 'bg-white text-gray-900 shadow-sm font-medium'
                : 'text-gray-500 hover:text-gray-700'
            )}
          >
            <Network className="w-4 h-4" />
            네트워크
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md transition-all',
              viewMode === 'list'
                ? 'bg-white text-gray-900 shadow-sm font-medium'
                : 'text-gray-500 hover:text-gray-700'
            )}
          >
            <List className="w-4 h-4" />
            목록
          </button>
        </div>
      </header>

      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full" />
        </div>
      ) : (
        <div className="flex-1 flex overflow-hidden">
          {/* 왼쪽: 통계 패널 */}
          <aside className="w-64 bg-white border-r border-gray-200 flex flex-col overflow-y-auto flex-shrink-0">
            <div className="p-4 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">개요</h3>
              <div className="space-y-2.5">
                <StatItem icon={Tag} label="총 코드" value={codes.length} />
                <StatItem icon={Hash} label="총 적용" value={totalApplications} />
              </div>
            </div>

            {/* 레벨별 */}
            <div className="p-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">코딩 단계</h3>
              {(Object.entries(levelGroups) as [keyof typeof levelGroups, Code[]][]).map(([level, levelCodes]) => (
                <div key={level} className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className={cn(
                      'flex items-center gap-1.5 px-2 py-0.5 text-xs rounded-full font-medium',
                      LEVEL_COLORS[level].bg,
                      LEVEL_COLORS[level].text
                    )}>
                      <Circle className="w-2 h-2 fill-current" />
                      {LEVEL_COLORS[level].label}
                    </span>
                    <span className="text-xs text-gray-500">{levelCodes.length}개</span>
                  </div>
                  <div className="space-y-1 ml-1">
                    {levelCodes.slice(0, 8).map((code) => (
                      <div
                        key={code.id}
                        className="flex items-center justify-between py-0.5"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {code.color && (
                            <div
                              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                              style={{ backgroundColor: code.color }}
                            />
                          )}
                          <span className="text-xs text-gray-700 truncate">{code.name}</span>
                        </div>
                        <span className="text-xs text-gray-400 ml-2 flex-shrink-0">
                          {code._count?.codeApplications || 0}
                        </span>
                      </div>
                    ))}
                    {levelCodes.length > 8 && (
                      <p className="text-xs text-gray-400 py-0.5">+{levelCodes.length - 8}개 더</p>
                    )}
                  </div>
                </div>
              ))}

              {codes.length === 0 && (
                <div className="text-center py-8">
                  <Tag className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-400">코드가 없습니다</p>
                  <Link
                    href={`/projects/${projectId}/workspace`}
                    className="text-xs text-teal-600 hover:text-teal-700 mt-1 inline-block"
                  >
                    워크스페이스에서 코드 추가
                  </Link>
                </div>
              )}
            </div>
          </aside>

          {/* 오른쪽: 메인 뷰 */}
          <main className="flex-1 overflow-hidden">
            {viewMode === 'network' ? (
              networkData ? (
                <NetworkGraph data={networkData} />
              ) : (
                <div className="h-full flex items-center justify-center">
                  <div className="text-center">
                    <Network className="w-16 h-16 text-gray-200 mx-auto mb-4" />
                    <p className="text-gray-500 font-medium mb-1">네트워크 데이터가 없습니다</p>
                    <p className="text-sm text-gray-400">
                      워크스페이스에서 코드를 적용하면 관계 그래프가 생성됩니다
                    </p>
                    <Link
                      href={`/projects/${projectId}/workspace`}
                      className="inline-flex items-center gap-1.5 mt-4 text-sm text-teal-600 hover:text-teal-700"
                    >
                      워크스페이스 열기
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              )
            ) : (
              <div className="h-full overflow-y-auto p-6">
                <CodeListView codes={codes} levelGroups={levelGroups} />
              </div>
            )}
          </main>
        </div>
      )}
    </div>
  )
}

function StatItem({
  icon: Icon,
  label,
  value,
}: {
  icon: React.FC<{ className?: string }>
  label: string
  value: number
}) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <Icon className="w-4 h-4" />
        {label}
      </div>
      <span className="text-sm font-semibold text-gray-900">{value}</span>
    </div>
  )
}

function CodeListView({
  codes,
  levelGroups,
}: {
  codes: Code[]
  levelGroups: Record<string, Code[]>
}) {
  if (codes.length === 0) {
    return (
      <div className="text-center py-20">
        <Tag className="w-12 h-12 text-gray-200 mx-auto mb-4" />
        <p className="text-gray-500">코드가 없습니다</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-3xl">
      {(Object.entries(levelGroups) as [keyof typeof LEVEL_COLORS, Code[]][]).map(([level, levelCodes]) => (
        levelCodes.length > 0 && (
          <div key={level}>
            <div className="flex items-center gap-2 mb-3">
              <span className={cn(
                'px-2.5 py-1 text-xs rounded-full font-medium',
                LEVEL_COLORS[level].bg,
                LEVEL_COLORS[level].text
              )}>
                {LEVEL_COLORS[level].label}
              </span>
              <span className="text-sm text-gray-500">{levelCodes.length}개</span>
            </div>
            <div className="space-y-2">
              {levelCodes.map((code) => (
                <div
                  key={code.id}
                  className="flex items-center gap-3 p-3 bg-white rounded-lg border border-gray-200 hover:shadow-sm transition-shadow"
                >
                  <div
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: code.color || '#94a3b8' }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-900">{code.name}</span>
                      {code.isAiSuggested && (
                        <span className="px-1.5 py-0.5 text-xs bg-indigo-100 text-indigo-600 rounded">AI</span>
                      )}
                    </div>
                    {code.description && (
                      <p className="text-xs text-gray-500 mt-0.5 truncate">{code.description}</p>
                    )}
                  </div>
                  <span className="text-sm font-semibold text-gray-700 flex-shrink-0">
                    {code._count?.codeApplications || 0}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )
      ))}
    </div>
  )
}
