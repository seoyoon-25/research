'use client'

import { useState, useRef, useEffect, forwardRef, memo, useCallback } from 'react'
import { Edit2, Check, X, User, Clock, Loader2 } from 'lucide-react'
import { useAudioStore } from '@/lib/stores/audio-store'
import { useSeekToTime } from './AudioPlayer'
import { formatTime, cn } from '@/lib/utils'
import { getCodeApplicationStyle, getSegmentHighlightStyle } from '@/lib/worker-colors'

// 타입 정의
export interface Speaker {
  id: string
  name: string
  label: string
}

export interface CodeApplication {
  id: string
  code: {
    id: string
    name: string
    color: string | null
  }
  user: {
    id: string
    name: string | null
  }
}

export interface SegmentData {
  id: string
  text: string
  startTime: number
  endTime: number
  speaker: Speaker | null
  speakerOrigin: 'SOUTH_KOREAN' | 'NORTH_KOREAN' | 'UNKNOWN'
  isAiSuggested: boolean
  codeApplications: CodeApplication[]
}

interface SegmentProps {
  segment: SegmentData
  currentUserId: string
  onApplyCode?: (segmentId: string, codeId: string) => Promise<void>
  onSegmentUpdated?: (segment: SegmentData) => void
}

const Segment = forwardRef<HTMLDivElement, SegmentProps>(
  ({ segment, currentUserId, onApplyCode, onSegmentUpdated }, ref) => {
    const [isEditing, setIsEditing] = useState(false)
    const [editText, setEditText] = useState(segment.text)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const textareaRef = useRef<HTMLTextAreaElement>(null)

    // zustand 스토어에서 필요한 값만 선택적으로 구독
    const currentTime = useAudioStore((state) => state.currentTime)
    const selectedSegmentId = useAudioStore((state) => state.selectedSegmentId)
    const activeCodeId = useAudioStore((state) => state.activeCodeId)
    const setSelectedSegmentId = useAudioStore((state) => state.setSelectedSegmentId)
    const seekTo = useSeekToTime()

    // 현재 재생 중인 세그먼트인지 확인
    const isActive = currentTime >= segment.startTime && currentTime < segment.endTime
    const isSelected = selectedSegmentId === segment.id

    // 편집 모드 진입 시 포커스
    useEffect(() => {
      if (isEditing && textareaRef.current) {
        textareaRef.current.focus()
        textareaRef.current.selectionStart = textareaRef.current.value.length
      }
    }, [isEditing])

    // segment.text가 외부에서 변경되면 editText 동기화
    useEffect(() => {
      if (!isEditing) {
        setEditText(segment.text)
      }
    }, [segment.text, isEditing])

    // 저장 핸들러
    const handleSave = useCallback(async () => {
      const trimmedText = editText.trim()

      if (trimmedText === segment.text) {
        setIsEditing(false)
        return
      }

      if (!trimmedText) {
        setError('텍스트를 입력해주세요')
        return
      }

      setSaving(true)
      setError(null)

      try {
        const response = await fetch(`/api/transcripts/segments/${segment.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: trimmedText }),
        })

        if (!response.ok) {
          const data = await response.json()
          throw new Error(data.error || '저장에 실패했습니다')
        }

        const { data } = await response.json()
        onSegmentUpdated?.(data)
        setIsEditing(false)
      } catch (err) {
        setError(err instanceof Error ? err.message : '저장에 실패했습니다')
      } finally {
        setSaving(false)
      }
    }, [editText, segment.id, segment.text, onSegmentUpdated])

    // 취소 핸들러
    const handleCancel = useCallback(() => {
      setEditText(segment.text)
      setIsEditing(false)
      setError(null)
    }, [segment.text])

    // 텍스트 클릭 핸들러
    const handleTextClick = useCallback(() => {
      if (activeCodeId && onApplyCode) {
        onApplyCode(segment.id, activeCodeId)
      } else {
        setSelectedSegmentId(segment.id)
      }
    }, [activeCodeId, onApplyCode, segment.id, setSelectedSegmentId])

    // 시간 클릭 핸들러 (해당 시간으로 이동)
    const handleTimeClick = useCallback(() => {
      seekTo(segment.startTime)
    }, [seekTo, segment.startTime])

    // 키보드 핸들러
    const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSave()
      } else if (e.key === 'Escape') {
        handleCancel()
      }
    }, [handleSave, handleCancel])

    // 출신 배지 스타일
    const speakerOriginStyles = {
      SOUTH_KOREAN: 'bg-blue-100 text-blue-700',
      NORTH_KOREAN: 'bg-orange-100 text-orange-700',
      UNKNOWN: 'bg-gray-100 text-gray-700',
    }

    const speakerOriginLabels = {
      SOUTH_KOREAN: '남한',
      NORTH_KOREAN: '북한',
      UNKNOWN: '미분류',
    }

    // 하이라이트 스타일 (작업자 색상)
    const highlightStyle = getSegmentHighlightStyle(segment.codeApplications, currentUserId)

    return (
      <div
        ref={ref}
        className={cn(
          'group relative py-3 px-3 rounded-lg mb-2 transition-all duration-200',
          isActive && 'bg-teal-50 border-l-4 border-l-teal-500',
          isSelected && !isActive && 'bg-gray-50 ring-1 ring-gray-200',
          !isActive && !isSelected && 'hover:bg-gray-50'
        )}
        style={!isActive ? highlightStyle : undefined}
      >
        {/* 상단: 화자, 시간, 편집 버튼 */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            {segment.speaker && (
              <div className="flex items-center gap-1.5">
                <User className="w-4 h-4 text-gray-400" />
                <span className="text-sm font-medium text-gray-700">
                  {segment.speaker.name}
                </span>
                <span
                  className={cn(
                    'text-xs px-1.5 py-0.5 rounded',
                    speakerOriginStyles[segment.speakerOrigin]
                  )}
                >
                  {speakerOriginLabels[segment.speakerOrigin]}
                </span>
              </div>
            )}
            {segment.isAiSuggested && (
              <span className="text-xs px-1.5 py-0.5 bg-purple-100 text-purple-700 rounded">
                AI
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleTimeClick}
              className="flex items-center gap-1 text-xs text-gray-500 hover:text-teal-600 transition-colors"
            >
              <Clock className="w-3 h-3" />
              <span className="tabular-nums">{formatTime(segment.startTime)}</span>
            </button>

            {!isEditing && (
              <button
                onClick={() => setIsEditing(true)}
                className="p-1 opacity-0 group-hover:opacity-100 hover:bg-gray-200 rounded transition-all"
                title="편집"
              >
                <Edit2 className="w-4 h-4 text-gray-500" />
              </button>
            )}
          </div>
        </div>

        {/* 텍스트 영역 */}
        {isEditing ? (
          <div className="space-y-2">
            <textarea
              ref={textareaRef}
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              onKeyDown={handleKeyDown}
              onBlur={() => {
                // blur 시 저장 (다른 버튼 클릭 시 제외)
                setTimeout(() => {
                  if (document.activeElement !== textareaRef.current) {
                    handleSave()
                  }
                }, 100)
              }}
              rows={Math.min(Math.max(editText.split('\n').length, 2), 6)}
              disabled={saving}
              className={cn(
                'w-full px-3 py-2 border rounded-lg resize-none',
                'focus:ring-2 focus:ring-teal-500 focus:border-transparent',
                'disabled:bg-gray-100 disabled:cursor-not-allowed',
                error ? 'border-red-300' : 'border-gray-300'
              )}
              placeholder="텍스트를 입력하세요..."
            />

            {error && <p className="text-xs text-red-600">{error}</p>}

            <div className="flex justify-end gap-2">
              <button
                onClick={handleCancel}
                className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                disabled={saving}
              >
                <X className="w-4 h-4 text-gray-500" />
              </button>
              <button
                onClick={handleSave}
                className="p-1.5 hover:bg-teal-100 rounded transition-colors"
                disabled={saving}
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 text-teal-600 animate-spin" />
                ) : (
                  <Check className="w-4 h-4 text-teal-600" />
                )}
              </button>
            </div>
          </div>
        ) : (
          <p
            onClick={handleTextClick}
            className={cn(
              'text-gray-800 leading-relaxed cursor-pointer whitespace-pre-wrap',
              activeCodeId && 'hover:bg-yellow-100 rounded px-1 -mx-1'
            )}
          >
            {segment.text}
          </p>
        )}

        {/* 적용된 코드 */}
        {segment.codeApplications.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {segment.codeApplications.map((app) => {
              const style = getCodeApplicationStyle(
                app.code.color,
                app.user.id,
                currentUserId
              )

              return (
                <span
                  key={app.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full"
                  style={{
                    backgroundColor: style.backgroundColor,
                    color: style.color,
                    opacity: style.opacity,
                  }}
                  title={`${app.code.name} (${app.user.name || '알 수 없음'})`}
                >
                  {app.code.name}
                  {app.user.id !== currentUserId && (
                    <span className="text-[10px] opacity-70">
                      {app.user.name?.charAt(0) || '?'}
                    </span>
                  )}
                </span>
              )
            })}
          </div>
        )}
      </div>
    )
  }
)

Segment.displayName = 'Segment'

// 메모이제이션으로 불필요한 리렌더링 방지
export default memo(Segment, (prevProps, nextProps) => {
  // 세그먼트 데이터가 같고, currentUserId가 같으면 리렌더링 방지
  return (
    prevProps.segment.id === nextProps.segment.id &&
    prevProps.segment.text === nextProps.segment.text &&
    prevProps.segment.speakerOrigin === nextProps.segment.speakerOrigin &&
    prevProps.segment.codeApplications.length === nextProps.segment.codeApplications.length &&
    prevProps.currentUserId === nextProps.currentUserId
  )
})
