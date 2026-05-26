'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  Plus,
  Mic,
  Upload,
  FileText,
  Code2,
  Settings,
  MoreVertical,
  Trash2,
  ChevronRight,
  Youtube,
  Play,
  Loader2,
  CheckCircle,
  XCircle,
  Clock,
  Network,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface Interview {
  id: string
  title: string
  description: string | null
  status: 'PENDING' | 'PROCESSING' | 'DONE' | 'FAILED'
  participantCode: string | null
  audioUrl: string | null
  duration: number | null
  createdAt: string
  _count: { segments: number }
}

interface YoutubeVideo {
  id: string
  youtubeId: string
  title: string
  channelName: string
  thumbnail: string | null
  createdAt: string
  _count: { comments: number }
}

interface Project {
  id: string
  name: string
  description: string | null
  module: 'INTERVIEW' | 'YOUTUBE'
  methodology: string | null
  _count: { interviews: number; codes: number; memos: number }
}

export default function ProjectHomePage({ params }: { params: { id: string } }) {
  const projectId = params.id
  const [project, setProject] = useState<Project | null>(null)
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [videos, setVideos] = useState<YoutubeVideo[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showAddVideoModal, setShowAddVideoModal] = useState(false)

  useEffect(() => { fetchData() }, [projectId])

  async function fetchData() {
    setLoading(true)
    try {
      const projectRes = await fetch(`/api/projects/${projectId}`)
      const projectJson = await projectRes.json()
      const proj = projectJson.data as Project
      setProject(proj)

      if (proj?.module === 'YOUTUBE') {
        const videosRes = await fetch(`/api/projects/${projectId}/youtube`)
        if (videosRes.ok) {
          const videosJson = await videosRes.json()
          setVideos(videosJson.data || [])
        }
      } else {
        const interviewsRes = await fetch(`/api/projects/${projectId}/interviews`)
        if (interviewsRes.ok) {
          const interviewsJson = await interviewsRes.json()
          setInterviews(interviewsJson.data || [])
        }
      }
    } catch (error) {
      console.error('Failed to fetch data:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4" />
          <div className="h-4 bg-gray-200 rounded w-1/2" />
        </div>
      </div>
    )
  }

  if (!project) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-8">
        <p className="text-gray-500">프로젝트를 찾을 수 없습니다</p>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      {/* 브레드크럼 */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/projects" className="hover:text-gray-700">프로젝트</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900">{project.name}</span>
      </div>

      {/* 프로젝트 헤더 */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-8 shadow-sm">
        <div className="flex justify-between items-start">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <div className={cn(
                'w-8 h-8 rounded-lg flex items-center justify-center',
                project.module === 'YOUTUBE' ? 'bg-red-100' : 'bg-teal-100'
              )}>
                {project.module === 'YOUTUBE'
                  ? <Youtube className="w-4 h-4 text-red-600" />
                  : <Mic className="w-4 h-4 text-teal-600" />
                }
              </div>
              <h1 className="text-xl font-bold text-gray-900">{project.name}</h1>
              <span className={cn(
                'px-2 py-0.5 text-xs rounded-full font-medium',
                project.module === 'YOUTUBE' ? 'bg-red-50 text-red-700' : 'bg-teal-50 text-teal-700'
              )}>
                {project.module === 'YOUTUBE' ? 'YouTube 분석' : '인터뷰 분석'}
              </span>
            </div>
            {project.description && (
              <p className="text-gray-500 text-sm mb-3">{project.description}</p>
            )}
            {project.methodology && (
              <span className="inline-block px-3 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">
                {project.methodology}
              </span>
            )}
          </div>
          <Link
            href={`/projects/${projectId}/settings`}
            className="p-2 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-600 transition-colors"
          >
            <Settings className="w-5 h-5" />
          </Link>
        </div>

        {/* 통계 */}
        <div className="grid grid-cols-4 gap-4 mt-6 pt-6 border-t border-gray-100">
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">
              {project.module === 'YOUTUBE' ? videos.length : project._count.interviews}
            </div>
            <div className="text-xs text-gray-500">{project.module === 'YOUTUBE' ? '영상' : '인터뷰'}</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">{project._count.codes}</div>
            <div className="text-xs text-gray-500">코드</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">{project._count.memos}</div>
            <div className="text-xs text-gray-500">메모</div>
          </div>
          <div className="text-center">
            <Link
              href={`/projects/${projectId}/codebook`}
              className="block hover:opacity-80 transition-opacity"
            >
              <div className="text-2xl font-bold text-teal-600">↗</div>
              <div className="text-xs text-gray-500">코드북</div>
            </Link>
          </div>
        </div>
      </div>

      {/* 빠른 이동 */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        <Link
          href={`/projects/${projectId}/workspace`}
          className="flex items-center gap-3 p-4 bg-teal-50 border border-teal-200 rounded-xl hover:bg-teal-100 transition-colors group"
        >
          <div className="w-10 h-10 bg-teal-600 rounded-lg flex items-center justify-center group-hover:scale-105 transition-transform">
            <Code2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-semibold text-teal-900">코딩 워크스페이스</div>
            <div className="text-xs text-teal-600">세그먼트에 코드 적용</div>
          </div>
          <ChevronRight className="w-4 h-4 text-teal-500 ml-auto" />
        </Link>
        <Link
          href={`/projects/${projectId}/codebook`}
          className="flex items-center gap-3 p-4 bg-purple-50 border border-purple-200 rounded-xl hover:bg-purple-100 transition-colors group"
        >
          <div className="w-10 h-10 bg-purple-600 rounded-lg flex items-center justify-center group-hover:scale-105 transition-transform">
            <Network className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-semibold text-purple-900">코드 네트워크</div>
            <div className="text-xs text-purple-600">공출현 관계 시각화</div>
          </div>
          <ChevronRight className="w-4 h-4 text-purple-500 ml-auto" />
        </Link>
      </div>

      {/* 자료 섹션 */}
      {project.module === 'YOUTUBE' ? (
        <YoutubeSection
          videos={videos}
          projectId={projectId}
          onAddVideo={() => setShowAddVideoModal(true)}
          onDeleted={fetchData}
        />
      ) : (
        <InterviewSection
          interviews={interviews}
          projectId={projectId}
          onAddInterview={() => setShowCreateModal(true)}
        />
      )}

      {/* 모달들 */}
      {showCreateModal && (
        <CreateInterviewModal
          projectId={projectId}
          onClose={() => setShowCreateModal(false)}
          onCreated={() => { setShowCreateModal(false); fetchData() }}
        />
      )}
      {showAddVideoModal && (
        <AddYoutubeModal
          projectId={projectId}
          onClose={() => setShowAddVideoModal(false)}
          onAdded={() => { setShowAddVideoModal(false); fetchData() }}
        />
      )}
    </div>
  )
}

// ─── YouTube 섹션 ──────────────────────────────────────────────────────────

function YoutubeSection({
  videos,
  projectId,
  onAddVideo,
  onDeleted,
}: {
  videos: YoutubeVideo[]
  projectId: string
  onAddVideo: () => void
  onDeleted: () => void
}) {
  async function handleDelete(videoId: string) {
    if (!confirm('영상을 삭제하시겠습니까?')) return
    await fetch(`/api/projects/${projectId}/youtube/${videoId}`, { method: 'DELETE' })
    onDeleted()
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-base font-semibold text-gray-900">YouTube 영상</h2>
        <button
          onClick={onAddVideo}
          className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          영상 추가
        </button>
      </div>

      {videos.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <Youtube className="w-8 h-8 text-red-400" />
          </div>
          <h3 className="text-base font-medium text-gray-900 mb-2">아직 영상이 없습니다</h3>
          <p className="text-sm text-gray-500 mb-6">YouTube URL을 입력하면 자동으로 자막을 추출합니다</p>
          <button
            onClick={onAddVideo}
            className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            첫 영상 추가하기
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {videos.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              projectId={projectId}
              onDelete={() => handleDelete(video.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function VideoCard({
  video,
  projectId,
  onDelete,
}: {
  video: YoutubeVideo
  projectId: string
  onDelete: () => void
}) {
  const [showMenu, setShowMenu] = useState(false)

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-md transition-shadow">
      <div className="flex gap-4 items-start">
        {/* 썸네일 */}
        <div className="w-32 h-20 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
          {video.thumbnail ? (
            <img src={video.thumbnail} alt={video.title} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Youtube className="w-8 h-8 text-gray-300" />
            </div>
          )}
        </div>

        {/* 정보 */}
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 truncate mb-1">{video.title}</h3>
          <p className="text-sm text-gray-500 mb-2">{video.channelName}</p>
          <div className="flex items-center gap-3 text-xs text-gray-400">
            <span className="flex items-center gap-1">
              <FileText className="w-3 h-3" />
              자막 {video._count.comments}개
            </span>
            <a
              href={`https://youtube.com/watch?v=${video.youtubeId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-red-500 hover:text-red-700"
            >
              <Play className="w-3 h-3" />
              원본 보기
            </a>
          </div>
        </div>

        {/* 액션 */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <Link
            href={`/projects/${projectId}/workspace?video=${video.id}`}
            className="flex items-center gap-2 px-3 py-1.5 bg-teal-600 text-white text-sm rounded-lg hover:bg-teal-700 transition-colors"
          >
            <Code2 className="w-4 h-4" />
            코딩
          </Link>
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="p-1.5 hover:bg-gray-100 rounded-lg"
            >
              <MoreVertical className="w-4 h-4 text-gray-400" />
            </button>
            {showMenu && (
              <div className="absolute right-0 mt-1 w-32 bg-white rounded-lg shadow-lg border border-gray-200 z-10">
                <button
                  onClick={() => { setShowMenu(false); onDelete() }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                  삭제
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── 인터뷰 섹션 ───────────────────────────────────────────────────────────

function InterviewSection({
  interviews,
  projectId,
  onAddInterview,
}: {
  interviews: Interview[]
  projectId: string
  onAddInterview: () => void
}) {
  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-base font-semibold text-gray-900">인터뷰</h2>
        <button
          onClick={onAddInterview}
          className="flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          인터뷰 추가
        </button>
      </div>

      {interviews.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div className="w-16 h-16 bg-teal-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <Mic className="w-8 h-8 text-teal-400" />
          </div>
          <h3 className="text-base font-medium text-gray-900 mb-2">인터뷰가 없습니다</h3>
          <p className="text-sm text-gray-500 mb-6">오디오 파일을 업로드하면 AI가 자동으로 전사합니다</p>
          <button
            onClick={onAddInterview}
            className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            인터뷰 추가하기
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {interviews.map((interview) => (
            <InterviewCard key={interview.id} interview={interview} projectId={projectId} />
          ))}
        </div>
      )}
    </div>
  )
}

function InterviewCard({ interview, projectId }: { interview: Interview; projectId: string }) {
  const [showMenu, setShowMenu] = useState(false)

  const statusConfig = {
    PENDING: { color: 'bg-yellow-100 text-yellow-700', label: '대기 중', icon: Clock },
    PROCESSING: { color: 'bg-blue-100 text-blue-700', label: '처리 중', icon: Loader2 },
    DONE: { color: 'bg-green-100 text-green-700', label: '완료', icon: CheckCircle },
    FAILED: { color: 'bg-red-100 text-red-700', label: '실패', icon: XCircle },
  }
  const cfg = statusConfig[interview.status]
  const Icon = cfg.icon

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h3 className="font-semibold text-gray-900">{interview.title}</h3>
            <span className={cn('flex items-center gap-1 px-2 py-0.5 text-xs rounded-full', cfg.color)}>
              <Icon className="w-3 h-3" />
              {cfg.label}
            </span>
            {interview.participantCode && (
              <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-600 rounded-full">
                {interview.participantCode}
              </span>
            )}
          </div>
          {interview.description && (
            <p className="text-sm text-gray-500 mb-2">{interview.description}</p>
          )}
          <div className="flex items-center gap-4 text-xs text-gray-400">
            <span className="flex items-center gap-1">
              <FileText className="w-3 h-3" />
              세그먼트 {interview._count.segments}개
            </span>
            {interview.duration && (
              <span>{Math.floor(interview.duration / 60)}분 {interview.duration % 60}초</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {interview.status === 'DONE' && (
            <Link
              href={`/projects/${projectId}/workspace?interview=${interview.id}`}
              className="flex items-center gap-2 px-3 py-1.5 bg-teal-600 text-white text-sm rounded-lg hover:bg-teal-700 transition-colors"
            >
              <Code2 className="w-4 h-4" />
              코딩
            </Link>
          )}
          {interview.status === 'PENDING' && !interview.audioUrl && (
            <Link
              href={`/projects/${projectId}/interviews/${interview.id}/upload`}
              className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 text-gray-700 text-sm rounded-lg hover:bg-gray-200 transition-colors"
            >
              <Upload className="w-4 h-4" />
              업로드
            </Link>
          )}
          <div className="relative">
            <button onClick={() => setShowMenu(!showMenu)} className="p-1.5 hover:bg-gray-100 rounded">
              <MoreVertical className="w-4 h-4 text-gray-400" />
            </button>
            {showMenu && (
              <div className="absolute right-0 mt-1 w-32 bg-white rounded-lg shadow-lg border border-gray-200 z-10">
                <button className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50">
                  <Trash2 className="w-4 h-4" />
                  삭제
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── YouTube 추가 모달 ────────────────────────────────────────────────────

function AddYoutubeModal({
  projectId,
  onClose,
  onAdded,
}: {
  projectId: string
  onClose: () => void
  onAdded: () => void
}) {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setProgress('YouTube 영상 정보를 가져오는 중...')

    try {
      const res = await fetch(`/api/projects/${projectId}/youtube`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      })

      const json = await res.json()

      if (!res.ok) {
        setError(json.error || '오류가 발생했습니다')
        return
      }

      setProgress(`완료! 자막 ${json.captionCount || 0}개가 추출되었습니다.`)
      setTimeout(onAdded, 1000)
    } catch {
      setError('네트워크 오류가 발생했습니다')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-lg p-6 shadow-xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
            <Youtube className="w-5 h-5 text-red-600" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-gray-900">YouTube 영상 추가</h2>
            <p className="text-xs text-gray-500">URL을 입력하면 자막이 자동으로 추출됩니다</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              YouTube URL
            </label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
              disabled={loading}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent text-sm disabled:bg-gray-50"
              placeholder="https://www.youtube.com/watch?v=..."
            />
            <p className="mt-1 text-xs text-gray-400">
              예시: https://youtu.be/dQw4w9WgXcQ
            </p>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              <XCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {progress && !error && (
            <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
              {loading ? (
                <Loader2 className="w-4 h-4 flex-shrink-0 animate-spin" />
              ) : (
                <CheckCircle className="w-4 h-4 flex-shrink-0" />
              )}
              {progress}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg disabled:opacity-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={loading || !url.trim()}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? '추출 중...' : '추가하기'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── 인터뷰 생성 모달 ─────────────────────────────────────────────────────

function CreateInterviewModal({
  projectId,
  onClose,
  onCreated,
}: {
  projectId: string
  onClose: () => void
  onCreated: () => void
}) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [participantCode, setParticipantCode] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await fetch('/api/interviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, title, description, participantCode }),
      })
      if (res.ok) onCreated()
    } catch (error) {
      console.error('Failed to create interview:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-md p-6 shadow-xl">
        <h2 className="text-base font-semibold mb-5">새 인터뷰</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">제목 *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
              placeholder="예: 1차 인터뷰"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">참여자 코드</label>
            <input
              type="text"
              value={participantCode}
              onChange={(e) => setParticipantCode(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
              placeholder="예: P01"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">설명</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm resize-none"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg">
              취소
            </button>
            <button
              type="submit"
              disabled={loading || !title}
              className="px-4 py-2 bg-teal-600 text-white text-sm rounded-lg hover:bg-teal-700 disabled:opacity-50 transition-colors"
            >
              {loading ? '생성 중...' : '생성'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
