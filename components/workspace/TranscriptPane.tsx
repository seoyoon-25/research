'use client'

import { useRef, useEffect, useCallback, useState } from 'react'
import { useAudioStore } from '@/lib/stores/audio-store'
import Segment, { SegmentData } from './Segment'

interface TranscriptPaneProps {
  segments: SegmentData[]
  currentUserId: string
  onApplyCode?: (segmentId: string, codeId: string) => Promise<void>
  onSegmentsChange?: (segments: SegmentData[]) => void
}

export default function TranscriptPane({
  segments: initialSegments,
  currentUserId,
  onApplyCode,
  onSegmentsChange,
}: TranscriptPaneProps) {
  const [segments, setSegments] = useState<SegmentData[]>(initialSegments)
  const containerRef = useRef<HTMLDivElement>(null)
  const segmentRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const lastScrolledSegmentRef = useRef<string | null>(null)

  // zustand에서 currentTime 구독
  const currentTime = useAudioStore((state) => state.currentTime)

  // 외부에서 segments가 변경되면 동기화
  useEffect(() => {
    setSegments(initialSegments)
  }, [initialSegments])

  // 현재 재생 시간에 해당하는 세그먼트 찾기
  const currentSegment = segments.find(
    (s) => currentTime >= s.startTime && currentTime < s.endTime
  )

  // 현재 세그먼트로 자동 스크롤 (같은 세그먼트 연속 스크롤 방지)
  useEffect(() => {
    if (!currentSegment) return
    if (lastScrolledSegmentRef.current === currentSegment.id) return

    const segmentEl = segmentRefs.current.get(currentSegment.id)
    if (segmentEl && containerRef.current) {
      const container = containerRef.current
      const elementTop = segmentEl.offsetTop
      const elementHeight = segmentEl.offsetHeight
      const containerHeight = container.clientHeight
      const scrollTop = container.scrollTop

      // 화면 밖으로 나갈 때만 스크롤
      if (
        elementTop < scrollTop + 50 ||
        elementTop + elementHeight > scrollTop + containerHeight - 50
      ) {
        segmentEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
        lastScrolledSegmentRef.current = currentSegment.id
      }
    }
  }, [currentSegment])

  // 세그먼트 업데이트 핸들러
  const handleSegmentUpdated = useCallback(
    (updatedSegment: SegmentData) => {
      setSegments((prev) => {
        const newSegments = prev.map((s) =>
          s.id === updatedSegment.id ? updatedSegment : s
        )
        onSegmentsChange?.(newSegments)
        return newSegments
      })
    },
    [onSegmentsChange]
  )

  // ref 콜백
  const setSegmentRef = useCallback(
    (id: string) => (el: HTMLDivElement | null) => {
      if (el) {
        segmentRefs.current.set(id, el)
      } else {
        segmentRefs.current.delete(id)
      }
    },
    []
  )

  return (
    <div className="flex flex-col h-full">
      {/* 헤더 */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-white sticky top-0 z-10">
        <h2 className="font-semibold text-gray-900">전사본</h2>
        <div className="text-sm text-gray-500">{segments.length}개 세그먼트</div>
      </div>

      {/* 세그먼트 목록 */}
      <div ref={containerRef} className="flex-1 overflow-y-auto px-4 py-2">
        {segments.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-gray-400">
            <p>전사 데이터가 없습니다</p>
            <p className="text-sm mt-1">오디오 파일을 업로드하고 전사를 실행해주세요</p>
          </div>
        ) : (
          segments.map((segment) => (
            <Segment
              key={segment.id}
              ref={setSegmentRef(segment.id)}
              segment={segment}
              currentUserId={currentUserId}
              onApplyCode={onApplyCode}
              onSegmentUpdated={handleSegmentUpdated}
            />
          ))
        )}
      </div>
    </div>
  )
}
