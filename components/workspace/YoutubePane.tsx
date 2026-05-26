'use client'

import { useState, useCallback } from 'react'
import { Youtube, Play, ExternalLink, Tag, ChevronDown, ChevronUp, Sparkles } from 'lucide-react'
import { useAudioStore } from '@/lib/stores/audio-store'
import { cn } from '@/lib/utils'

interface Comment {
  id: string
  text: string
  sentiment: string | null
  likes: number
}

interface YoutubeVideo {
  id: string
  youtubeId: string
  title: string
  channelName: string
  thumbnail: string | null
  comments: Comment[]
}

interface YoutubePaneProps {
  video: YoutubeVideo
  projectId: string
}

// 자막 텍스트에서 타임스탬프 파싱 ([0:00-0:05] 형식)
function parseCaption(text: string): { time?: string; content: string } {
  const match = text.match(/^\[(\d+:\d+-\d+:\d+)\]\s*(.+)/)
  if (match) return { time: match[1], content: match[2] }
  return { content: text }
}

function getSentimentStyle(sentiment: string | null): string {
  switch (sentiment) {
    case 'positive': return 'bg-green-100 text-green-700'
    case 'negative': return 'bg-red-100 text-red-700'
    case 'caption': return 'bg-gray-100 text-gray-600'
    default: return 'bg-gray-100 text-gray-600'
  }
}

export default function YoutubePane({ video, projectId }: YoutubePaneProps) {
  const activeCodeId = useAudioStore((state) => state.activeCodeId)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [applying, setApplying] = useState<string | null>(null)
  const [appliedMap, setAppliedMap] = useState<Record<string, string[]>>({})

  // 세그먼트 클릭 → activeCode 적용
  const handleSegmentClick = useCallback(async (commentId: string) => {
    if (!activeCodeId) {
      // 선택된 코드 없으면 펼치기/접기
      setExpandedIds((prev) => {
        const next = new Set(prev)
        if (next.has(commentId)) next.delete(commentId)
        else next.add(commentId)
        return next
      })
      return
    }

    // 코드 적용 (youtube comment에는 별도 API 필요 - 현재는 로컬 상태로 표시)
    setApplying(commentId)
    try {
      setAppliedMap((prev) => {
        const codes = prev[commentId] || []
        if (codes.includes(activeCodeId)) {
          // 토글 제거
          return { ...prev, [commentId]: codes.filter((c) => c !== activeCodeId) }
        }
        return { ...prev, [commentId]: [...codes, activeCodeId] }
      })
    } finally {
      setApplying(null)
    }
  }, [activeCodeId])

  const isCaption = video.comments.length > 0 && video.comments[0].sentiment === 'caption'

  return (
    <div className="h-full flex flex-col">
      {/* 영상 정보 헤더 */}
      <div className="border-b border-gray-200 p-4 flex-shrink-0">
        <div className="flex gap-3 items-start">
          {video.thumbnail ? (
            <img
              src={video.thumbnail}
              alt={video.title}
              className="w-24 h-16 rounded-lg object-cover flex-shrink-0"
            />
          ) : (
            <div className="w-24 h-16 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <Youtube className="w-6 h-6 text-gray-400" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-semibold text-gray-900 line-clamp-2 mb-0.5">{video.title}</h3>
            <p className="text-xs text-gray-500 mb-2">{video.channelName}</p>
            <a
              href={`https://youtube.com/watch?v=${video.youtubeId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700"
            >
              <ExternalLink className="w-3 h-3" />
              원본 보기
            </a>
          </div>
        </div>

        {/* 코딩 가이드 */}
        {activeCodeId ? (
          <div className="mt-3 px-3 py-2 bg-teal-50 border border-teal-200 rounded-lg">
            <div className="flex items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-teal-600 flex-shrink-0" />
              <p className="text-xs text-teal-700 font-medium">코드 적용 모드</p>
            </div>
            <p className="text-xs text-teal-600 mt-0.5">세그먼트를 클릭하면 선택된 코드가 적용됩니다</p>
          </div>
        ) : (
          <div className="mt-3 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg">
            <p className="text-xs text-gray-500">오른쪽 패널에서 코드를 선택하면 클릭으로 즉시 적용됩니다</p>
          </div>
        )}
      </div>

      {/* 세그먼트/자막 목록 */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-xs text-gray-500 font-medium">
            {isCaption ? '자막' : '댓글'} {video.comments.length}개
          </span>
        </div>

        {video.comments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Sparkles className="w-8 h-8 text-gray-300 mb-3" />
            <p className="text-sm text-gray-500">자막이 없습니다</p>
            <p className="text-xs text-gray-400 mt-1">이 영상은 자막을 지원하지 않습니다</p>
          </div>
        ) : (
          video.comments.map((comment) => {
            const { time, content } = parseCaption(comment.text)
            const appliedCodes = appliedMap[comment.id] || []
            const isExpanded = expandedIds.has(comment.id)
            const isApplying = applying === comment.id

            return (
              <div
                key={comment.id}
                onClick={() => handleSegmentClick(comment.id)}
                className={cn(
                  'group relative p-3 rounded-lg border cursor-pointer transition-all select-none',
                  activeCodeId
                    ? 'border-teal-200 hover:border-teal-400 hover:bg-teal-50'
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50',
                  appliedCodes.length > 0 && 'border-l-4 border-l-teal-400',
                  isApplying && 'opacity-60'
                )}
              >
                {/* 타임스탬프 */}
                {time && (
                  <div className="flex items-center gap-1.5 mb-1">
                    <Play className="w-3 h-3 text-gray-400" />
                    <span className="text-xs text-gray-400 font-mono">{time}</span>
                  </div>
                )}

                {/* 텍스트 */}
                <p className={cn(
                  'text-sm text-gray-800 leading-relaxed',
                  !isExpanded && !isCaption && content.length > 120 && 'line-clamp-3'
                )}>
                  {content}
                </p>

                {/* 더보기 */}
                {!isCaption && content.length > 120 && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setExpandedIds((prev) => {
                      const next = new Set(prev)
                      if (next.has(comment.id)) next.delete(comment.id)
                      else next.add(comment.id)
                      return next
                    })}}
                    className="mt-1 text-xs text-gray-400 hover:text-gray-600 flex items-center gap-0.5"
                  >
                    {isExpanded ? <><ChevronUp className="w-3 h-3" />접기</> : <><ChevronDown className="w-3 h-3" />더보기</>}
                  </button>
                )}

                {/* 적용된 코드 pills */}
                {appliedCodes.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {appliedCodes.map((codeId) => (
                      <span
                        key={codeId}
                        className="px-2 py-0.5 bg-teal-100 text-teal-700 text-xs rounded-full"
                      >
                        {codeId}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
