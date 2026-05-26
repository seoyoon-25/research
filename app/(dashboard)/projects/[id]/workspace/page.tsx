'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { ArrowLeft, ChevronDown, Youtube, Mic, Network } from 'lucide-react'
import WorkspaceLayout from '@/components/workspace/WorkspaceLayout'
import AudioPlayer from '@/components/workspace/AudioPlayer'
import TranscriptPane from '@/components/workspace/TranscriptPane'
import CodePane from '@/components/workspace/CodePane'
import YoutubePane from '@/components/workspace/YoutubePane'
import { SegmentData } from '@/components/workspace/Segment'

interface Speaker {
  id: string
  name: string
  label: string
}

interface CodeApplication {
  id: string
  code: { id: string; name: string; color: string | null }
  user: { id: string; name: string | null }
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

interface YoutubeVideo {
  id: string
  youtubeId: string
  title: string
  channelName: string
  thumbnail: string | null
  comments: Array<{
    id: string
    text: string
    sentiment: string | null
    likes: number
  }>
}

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

interface Project {
  id: string
  name: string
  module: 'INTERVIEW' | 'YOUTUBE'
}

export default function WorkspacePage({ params }: { params: { id: string } }) {
  const projectId = params.id
  const searchParams = useSearchParams()
  const interviewId = searchParams.get('interview')
  const videoId = searchParams.get('video')
  const { data: session } = useSession()
  const currentUserId = session?.user?.id || ''

  const [project, setProject] = useState<Project | null>(null)
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [selectedInterview, setSelectedInterview] = useState<Interview | null>(null)
  const [videos, setVideos] = useState<YoutubeVideo[]>([])
  const [selectedVideo, setSelectedVideo] = useState<YoutubeVideo | null>(null)
  const [codes, setCodes] = useState<Code[]>([])
  const [loading, setLoading] = useState(true)
  const [showSelector, setShowSelector] = useState(false)

  useEffect(() => { fetchData() }, [projectId])

  useEffect(() => {
    if (!project) return
    if (project.module === 'YOUTUBE') {
      if (videoId && videos.length > 0) {
        fetchVideoDetail(videoId)
      } else if (videos.length > 0 && !selectedVideo) {
        fetchVideoDetail(videos[0].id)
      }
    } else {
      if (interviewId && interviews.length > 0) {
        const interview = interviews.find((i) => i.id === interviewId)
        if (interview) fetchInterviewDetail(interview.id)
      } else if (interviews.length > 0 && !selectedInterview) {
        fetchInterviewDetail(interviews[0].id)
      }
    }
  }, [interviewId, videoId, interviews, videos, project])

  async function fetchData() {
    setLoading(true)
    try {
      const [projectRes, codesRes] = await Promise.all([
        fetch(`/api/projects/${projectId}`),
        fetch(`/api/projects/${projectId}/codes`),
      ])

      if (projectRes.ok) {
        const pj = await projectRes.json()
        setProject(pj.data)

        if (pj.data?.module === 'YOUTUBE') {
          const vRes = await fetch(`/api/projects/${projectId}/youtube`)
          if (vRes.ok) {
            const vj = await vRes.json()
            setVideos(vj.data || [])
          }
        } else {
          const iRes = await fetch(`/api/projects/${projectId}/interviews`)
          if (iRes.ok) {
            const ij = await iRes.json()
            setInterviews(ij.data || [])
          }
        }
      }

      if (codesRes.ok) {
        const cj = await codesRes.json()
        setCodes(cj.data || [])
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

  async function fetchVideoDetail(id: string) {
    try {
      const res = await fetch(`/api/projects/${projectId}/youtube/${id}`)
      if (res.ok) {
        const json = await res.json()
        setSelectedVideo(json.data)
      }
    } catch (error) {
      console.error('Failed to fetch video:', error)
    }
  }

  const handleSegmentsChange = useCallback((segments: SegmentData[]) => {
    if (selectedInterview) {
      setSelectedInterview({ ...selectedInterview, segments })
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
        await fetchInterviewDetail(selectedInterview.id)
      }
    } catch (error) {
      console.error('Failed to apply code:', error)
    }
  }

  async function handleCreateCode(data: { name: string; description?: string; parentId?: string }) {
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

  async function handleUpdateCode(codeId: string, data: { name?: string; description?: string; color?: string }) {
    try {
      const res = await fetch(`/api/projects/${projectId}/codes/${codeId}`, {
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
    if (!confirm('코드를 삭제하시겠습니까?')) return
    try {
      await fetch(`/api/projects/${projectId}/codes/${codeId}`, { method: 'DELETE' })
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

  const isYoutube = project.module === 'YOUTUBE'
  const currentTitle = isYoutube ? selectedVideo?.title : selectedInterview?.title
  const items = isYoutube ? videos : interviews
  const segmentCount = isYoutube
    ? selectedVideo?.comments.length || 0
    : selectedInterview?.segments.length || 0

  return (
    <div className="h-screen flex flex-col">
      {/* 워크스페이스 헤더 */}
      <header className="bg-white border-b border-gray-200 px-4 py-2 flex items-center justify-between h-12">
        <div className="flex items-center gap-3">
          <Link href={`/projects/${projectId}`} className="p-1.5 hover:bg-gray-100 rounded-lg">
            <ArrowLeft className="w-4 h-4 text-gray-600" />
          </Link>

          <div className="flex items-center gap-2">
            <div className={`w-5 h-5 rounded flex items-center justify-center ${isYoutube ? 'bg-red-100' : 'bg-teal-100'}`}>
              {isYoutube
                ? <Youtube className="w-3 h-3 text-red-600" />
                : <Mic className="w-3 h-3 text-teal-600" />
              }
            </div>
            <div className="text-xs text-gray-400">{project.name}</div>
            <div className="text-gray-300">/</div>

            {/* 자료 선택 드롭다운 */}
            <div className="relative">
              <button
                onClick={() => setShowSelector(!showSelector)}
                className="flex items-center gap-1.5 text-sm font-medium text-gray-900 hover:text-teal-600 transition-colors"
              >
                {currentTitle || (isYoutube ? '영상 선택' : '인터뷰 선택')}
                <ChevronDown className="w-4 h-4" />
              </button>

              {showSelector && items.length > 0 && (
                <div className="absolute left-0 top-full mt-1 w-72 bg-white rounded-lg shadow-lg border border-gray-200 z-20 py-1">
                  {(items as Array<Interview | YoutubeVideo>).map((item) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        if (isYoutube) fetchVideoDetail(item.id)
                        else fetchInterviewDetail(item.id)
                        setShowSelector(false)
                      }}
                      className={`w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 transition-colors ${
                        (isYoutube ? selectedVideo?.id : selectedInterview?.id) === item.id
                          ? 'bg-teal-50 text-teal-700 font-medium'
                          : 'text-gray-700'
                      }`}
                    >
                      {'title' in item ? item.title : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-xs text-gray-400">
            {segmentCount}개 세그먼트 · {codes.length}개 코드
          </div>
          <Link
            href={`/projects/${projectId}/codebook`}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <Network className="w-3.5 h-3.5" />
            코드 네트워크
          </Link>
        </div>
      </header>

      {/* 워크스페이스 본문 */}
      {isYoutube ? (
        selectedVideo ? (
          <WorkspaceLayout
            leftPane={
              <YoutubePane
                video={selectedVideo}
                projectId={projectId}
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
          />
        ) : (
          <EmptyState
            message="영상을 선택하거나 추가하세요"
            action={<Link href={`/projects/${projectId}`} className="text-teal-600 hover:text-teal-700 text-sm">영상 추가하기</Link>}
          />
        )
      ) : (
        selectedInterview ? (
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
              selectedInterview.audioUrl ? (
                <AudioPlayer audioUrl={selectedInterview.audioUrl} />
              ) : undefined
            }
          />
        ) : (
          <EmptyState
            message="인터뷰를 선택하세요"
            action={
              interviews.length === 0
                ? <Link href={`/projects/${projectId}`} className="text-teal-600 hover:text-teal-700 text-sm">인터뷰 추가하기</Link>
                : undefined
            }
          />
        )
      )}
    </div>
  )
}

function EmptyState({ message, action }: { message: string; action?: React.ReactNode }) {
  return (
    <div className="flex-1 flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <p className="text-gray-500 mb-3">{message}</p>
        {action}
      </div>
    </div>
  )
}
