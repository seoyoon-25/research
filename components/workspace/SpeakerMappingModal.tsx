'use client'

import { useState, useEffect } from 'react'
import { X, User, MessageSquare, Clock, Save, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

type SpeakerOrigin = 'SOUTH_KOREAN' | 'NORTH_KOREAN' | 'UNKNOWN'

interface SampleSegment {
  id: string
  text: string
  startTime: number
}

interface Speaker {
  id: string
  label: string
  name: string
  segmentCount: number
  sampleSegment: SampleSegment | null
  speakerOrigin: SpeakerOrigin
}

interface SpeakerMappingModalProps {
  interviewId: string
  onClose: () => void
  onSaved?: () => void
}

export default function SpeakerMappingModal({
  interviewId,
  onClose,
  onSaved,
}: SpeakerMappingModalProps) {
  const [speakers, setSpeakers] = useState<Speaker[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 로컬 수정 상태
  const [editedSpeakers, setEditedSpeakers] = useState<
    Record<string, { name: string; speakerOrigin: SpeakerOrigin }>
  >({})

  // 화자 목록 로드
  useEffect(() => {
    async function fetchSpeakers() {
      try {
        const res = await fetch(`/api/interviews/${interviewId}/speakers`)
        if (!res.ok) throw new Error('Failed to fetch speakers')

        const json = await res.json()
        setSpeakers(json.data || [])

        // 초기 편집 상태 설정
        const initial: Record<string, { name: string; speakerOrigin: SpeakerOrigin }> = {}
        for (const speaker of json.data || []) {
          initial[speaker.id] = {
            name: speaker.name,
            speakerOrigin: speaker.speakerOrigin,
          }
        }
        setEditedSpeakers(initial)
      } catch (err) {
        setError('화자 목록을 불러오는데 실패했습니다')
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    fetchSpeakers()
  }, [interviewId])

  // 이름 변경 핸들러
  const handleNameChange = (speakerId: string, name: string) => {
    setEditedSpeakers((prev) => ({
      ...prev,
      [speakerId]: { ...prev[speakerId], name },
    }))
  }

  // 출신 변경 핸들러
  const handleOriginChange = (speakerId: string, speakerOrigin: SpeakerOrigin) => {
    setEditedSpeakers((prev) => ({
      ...prev,
      [speakerId]: { ...prev[speakerId], speakerOrigin },
    }))
  }

  // 저장 핸들러
  const handleSave = async () => {
    setSaving(true)
    setError(null)

    try {
      const updates = Object.entries(editedSpeakers).map(([id, data]) => ({
        id,
        name: data.name,
        speakerOrigin: data.speakerOrigin,
      }))

      const res = await fetch(`/api/interviews/${interviewId}/speakers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ speakers: updates }),
      })

      if (!res.ok) {
        const json = await res.json()
        throw new Error(json.error || 'Failed to save speakers')
      }

      onSaved?.()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장에 실패했습니다')
    } finally {
      setSaving(false)
    }
  }

  // 시간 포맷팅
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // 변경 사항 있는지 확인
  const hasChanges = speakers.some((speaker) => {
    const edited = editedSpeakers[speaker.id]
    return (
      edited &&
      (edited.name !== speaker.name || edited.speakerOrigin !== speaker.speakerOrigin)
    )
  })

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg w-full max-w-2xl max-h-[80vh] flex flex-col">
        {/* 헤더 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">화자 매핑</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              각 화자의 이름과 출신을 지정하세요
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* 본문 */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <p className="text-red-600">{error}</p>
            </div>
          ) : speakers.length === 0 ? (
            <div className="text-center py-12">
              <User className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">등록된 화자가 없습니다</p>
            </div>
          ) : (
            <div className="space-y-4">
              {speakers.map((speaker) => (
                <SpeakerCard
                  key={speaker.id}
                  speaker={speaker}
                  editedName={editedSpeakers[speaker.id]?.name || ''}
                  editedOrigin={editedSpeakers[speaker.id]?.speakerOrigin || 'UNKNOWN'}
                  onNameChange={(name) => handleNameChange(speaker.id, name)}
                  onOriginChange={(origin) => handleOriginChange(speaker.id, origin)}
                  formatTime={formatTime}
                />
              ))}
            </div>
          )}
        </div>

        {/* 푸터 */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 bg-gray-50">
          <p className="text-sm text-gray-500">
            {speakers.length}명의 화자
          </p>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              취소
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !hasChanges}
              className="flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              저장
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

interface SpeakerCardProps {
  speaker: Speaker
  editedName: string
  editedOrigin: SpeakerOrigin
  onNameChange: (name: string) => void
  onOriginChange: (origin: SpeakerOrigin) => void
  formatTime: (seconds: number) => string
}

function SpeakerCard({
  speaker,
  editedName,
  editedOrigin,
  onNameChange,
  onOriginChange,
  formatTime,
}: SpeakerCardProps) {
  const originOptions: { value: SpeakerOrigin; label: string; color: string }[] = [
    { value: 'SOUTH_KOREAN', label: '남한 출신', color: 'bg-blue-100 text-blue-700 border-blue-200' },
    { value: 'NORTH_KOREAN', label: '북한 출신', color: 'bg-orange-100 text-orange-700 border-orange-200' },
    { value: 'UNKNOWN', label: '미분류', color: 'bg-gray-100 text-gray-700 border-gray-200' },
  ]

  return (
    <div className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors">
      {/* 상단: 라벨 및 세그먼트 수 */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-teal-100 rounded-full flex items-center justify-center">
            <User className="w-4 h-4 text-teal-600" />
          </div>
          <span className="font-medium text-gray-900">{speaker.label}</span>
        </div>
        <span className="text-sm text-gray-500">
          {speaker.segmentCount}개 발화
        </span>
      </div>

      {/* 샘플 발화 */}
      {speaker.sampleSegment && (
        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center gap-2 mb-1">
            <MessageSquare className="w-3.5 h-3.5 text-gray-400" />
            <span className="text-xs text-gray-500">샘플 발화</span>
            <div className="flex items-center gap-1 text-xs text-gray-400">
              <Clock className="w-3 h-3" />
              {formatTime(speaker.sampleSegment.startTime)}
            </div>
          </div>
          <p className="text-sm text-gray-700 leading-relaxed">
            &ldquo;{speaker.sampleSegment.text}&rdquo;
          </p>
        </div>
      )}

      {/* 입력 필드들 */}
      <div className="grid grid-cols-2 gap-4">
        {/* 이름 입력 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            이름
          </label>
          <input
            type="text"
            value={editedName}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="예: 참여자 A, 면접자"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>

        {/* 출신 선택 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            출신
          </label>
          <div className="flex gap-1">
            {originOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => onOriginChange(option.value)}
                className={cn(
                  'flex-1 px-2 py-2 text-xs font-medium rounded-lg border transition-colors',
                  editedOrigin === option.value
                    ? option.color
                    : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
