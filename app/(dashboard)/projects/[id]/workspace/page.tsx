'use client'

import { useState, useEffect, use, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { ArrowLeft, ChevronDown } from 'lucide-react'
import WorkspaceLayout from '@/components/workspace/WorkspaceLayout'
import AudioPlayer from '@/components/workspace/AudioPlayer'
import TranscriptPane from '@/components/workspace/TranscriptPane'
import CodePane from '@/components/workspace/CodePane'
import { SegmentData } from '@/components/workspace/Segment'

interface Speaker {
  id: string
  name: string
  label: string
}

interface CodeApplication {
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

interface Segment {
  id: string
  text: string
  startTime: number
  endTime: number
  speaker: Speaker | null
  speakerOrigin: 'SOUTH_KOREAN' | 'NORTH_KOREAN' | 'UNKNOWN'
  isAiSuggested: boolean
  codeApplications: CodeApplication[]
}

interface Interview {
  id: string
  title: string
  audioUrl: string | null
  status: string
  speakers: Speaker[]
  segments: Segment[]
}

interface Code {
  id: string
  name: string
  description: string | null
  color: string | null
  level: 'OPEN' | 'AXIAL' | 'SELECTIVE'
  isAiSuggested: boolean
  parentId: string | null
  _count?: {
    codeApplications: number
  }
}

interface Project {
  id: string
  name: string
}

export default function WorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: projectId } = use(params)
  const searchParams = useSearchParams()
  const interviewId = searchParams.get('interview')
  const { data: session } = useSession()
  const currentUserId = session?.user?.id || ''

  const [project, setProject] = useState<Project | null>(null)
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [selectedInterview, setSelectedInterview] = useState<Interview | null>(null)
  const [codes, setCodes] = useState<Code[]>([])
  const [loading, setLoading] = useState(true)
  const [showInterviewSelector, setShowInterviewSelector] = useState(false)

  useEffect(() => {
    fetchData()
  }, [projectId])

  useEffect(() => {
    if (interviewId && interviews.length > 0) {
      const interview = interviews.find((i) => i.id === interviewId)
      if (interview) {
        fetchInterviewDetail(interview.id)
      }
    } else if (interviews.length > 0 && !selectedInterview) {
      fetchInterviewDetail(interviews[0].id)
    }
  }, [interviewId, interviews])

  async function fetchData() {
    setLoading(true)
    try {
      const [projectRes, interviewsRes, codesRes] = await Promise.all([
        fetch(`/api/projects/${projectId}`),
        fetch(`/api/projects/${projectId}/interviews`),
        fetch(`/api/projects/${projectId}/codes`),
      ])

      if (projectRes.ok) {
        const projectJson = await projectRes.json()
        setProject(projectJson.data)
      }

      if (interviewsRes.ok) {
        const interviewsJson = await interviewsRes.json()
        setInterviews(interviewsJson.data || [])
      }

      if (codesRes.ok) {
        const codesJson = await codesRes.json()
        setCodes(codesJson.data || [])
      }
    } catch (error) {
      console.error('Failed to fetch data:', error)
    } finally {
      setLoading(false)
    }
  }

  async function fetchInterviewDetail(id: string) {
    try {
      const res = await fetch(`/api/interviews/${id}`)
      if (res.ok) {
        const json = await res.json()
        setSelectedInterview(json.data)
      }
    } catch (error) {
      console.error('Failed to fetch interview:', error)
    }
  }

  // 세그먼트 목록 업데이트 핸들러
  const handleSegmentsChange = useCallback((segments: SegmentData[]) => {
    if (selectedInterview) {
      setSelectedInterview({
        ...selectedInterview,
        segments,
      })
    }
  }, [selectedInterview])

  async function handleApplyCode(segmentId: string, codeId: string) {
    try {
      const res = await fetch('/api/codes/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ segmentId, codeId, action: 'APPLY' }),
      })

      if (res.ok && selectedInterview) {
        // 인터뷰 다시 불러오기
        await fetchInterviewDetail(selectedInterview.id)
      }
    } catch (error) {
      console.error('Failed to apply code:', error)
    }
  }

  async function handleCreateCode(data: {
    name: string
    description?: string
    parentId?: string
  }) {
    try {
      const res = await fetch(`/api/projects/${projectId}/codes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      if (res.ok) {
        const json = await res.json()
        setCodes([...codes, json.data])
      }
    } catch (error) {
      console.error('Failed to create code:', error)
      throw error
    }
  }

  async function handleUpdateCode(
    codeId: string,
    data: { name?: string; description?: string; color?: string }
  ) {
    try {
      const res = await fetch(`/api/codes/${codeId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      if (res.ok) {
        const json = await res.json()
        setCodes(codes.map((c) => (c.id === codeId ? json.data : c)))
      }
    } catch (error) {
      console.error('Failed to update code:', error)
      throw error
    }
  }

  async function handleDeleteCode(codeId: string) {
    if (!confirm('정말 삭제하시겠습니까?')) return

    try {
      await fetch(`/api/codes/${codeId}`, { method: 'DELETE' })
      setCodes(codes.filter((c) => c.id !== codeId))
    } catch (error) {
      console.error('Failed to delete code:', error)
      throw error
    }
  }

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full" />
      </div>
    )
  }

  if (!project) {
    return (
      <div className="h-screen flex items-center justify-center">
        <p className="text-gray-500">프로젝트를 찾을 수 없습니다</p>
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col">
      {/* 워크스페이스 헤더 */}
      <header className="bg-white border-b border-gray-200 px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href={`/projects/${projectId}`}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </Link>

          <div>
            <div className="text-sm text-gray-500">{project.name}</div>
            {/* 인터뷰 선택 드롭다운 */}
            <div className="relative">
              <button
                onClick={() => setShowInterviewSelector(!showInterviewSelector)}
                className="flex items-center gap-2 font-semibold text-gray-900 hover:text-teal-600"
              >
                {selectedInterview?.title || '인터뷰 선택'}
                <ChevronDown className="w-4 h-4" />
              </button>

              {showInterviewSelector && (
                <div className="absolute left-0 top-full mt-1 w-64 bg-white rounded-lg shadow-lg border border-gray-200 z-20">
                  {interviews.map((interview) => (
                    <button
                      key={interview.id}
                      onClick={() => {
                        fetchInterviewDetail(interview.id)
                        setShowInterviewSelector(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 ${
                        selectedInterview?.id === interview.id
                          ? 'bg-teal-50 text-teal-700'
                          : 'text-gray-700'
                      }`}
                    >
                      {interview.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="text-sm text-gray-500">
          {selectedInterview?.segments.length || 0}개 세그먼트 | {codes.length}개 코드
        </div>
      </header>

      {/* 워크스페이스 본문 */}
      {selectedInterview ? (
        <WorkspaceLayout
          leftPane={
            <TranscriptPane
              segments={selectedInterview.segments}
              currentUserId={currentUserId}
              onApplyCode={handleApplyCode}
              onSegmentsChange={handleSegmentsChange}
            />
          }
          rightPane={
            <CodePane
              codes={codes}
              onCreateCode={handleCreateCode}
              onUpdateCode={handleUpdateCode}
              onDeleteCode={handleDeleteCode}
            />
          }
          bottomPane={
            selectedInterview.audioUrl && (
              <AudioPlayer audioUrl={selectedInterview.audioUrl} />
            )
          }
        />
      ) : (
        <div className="flex-1 flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <p className="text-gray-500 mb-4">인터뷰를 선택하세요</p>
            {interviews.length === 0 && (
              <Link
                href={`/projects/${projectId}`}
                className="text-teal-600 hover:text-teal-700"
              >
                인터뷰 추가하기
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
