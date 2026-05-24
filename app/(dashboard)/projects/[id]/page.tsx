'use client'

import { useState, useEffect, use } from 'react'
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
  _count: {
    segments: number
  }
}

interface Project {
  id: string
  name: string
  description: string | null
  module: 'INTERVIEW' | 'YOUTUBE'
  methodology: string | null
  _count: {
    interviews: number
    codes: number
    memos: number
  }
}

export default function ProjectHomePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: projectId } = use(params)
  const [project, setProject] = useState<Project | null>(null)
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)

  useEffect(() => {
    fetchData()
  }, [projectId])

  async function fetchData() {
    setLoading(true)
    try {
      const [projectRes, interviewsRes] = await Promise.all([
        fetch(`/api/projects/${projectId}`),
        fetch(`/api/projects/${projectId}/interviews`),
      ])

      const projectJson = await projectRes.json()
      setProject(projectJson.data)

      if (interviewsRes.ok) {
        const interviewsJson = await interviewsRes.json()
        setInterviews(interviewsJson.data || [])
      }
    } catch (error) {
      console.error('Failed to fetch data:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4" />
          <div className="h-4 bg-gray-200 rounded w-1/2" />
        </div>
      </div>
    )
  }

  if (!project) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <p className="text-gray-500">프로젝트를 찾을 수 없습니다</p>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* 브레드크럼 */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/projects" className="hover:text-gray-700">
          프로젝트
        </Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900">{project.name}</span>
      </div>

      {/* 프로젝트 헤더 */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              {project.name}
            </h1>
            {project.description && (
              <p className="text-gray-600 mb-4">{project.description}</p>
            )}
            {project.methodology && (
              <span className="inline-block px-3 py-1 bg-gray-100 text-gray-600 text-sm rounded-full">
                {project.methodology}
              </span>
            )}
          </div>
          <button className="p-2 hover:bg-gray-100 rounded-lg">
            <Settings className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* 통계 */}
        <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-gray-100">
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">
              {project._count.interviews}
            </div>
            <div className="text-sm text-gray-500">인터뷰</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">
              {project._count.codes}
            </div>
            <div className="text-sm text-gray-500">코드</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">
              {project._count.memos}
            </div>
            <div className="text-sm text-gray-500">메모</div>
          </div>
        </div>
      </div>

      {/* 인터뷰 섹션 */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-lg font-semibold text-gray-900">인터뷰</h2>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700"
        >
          <Plus className="w-5 h-5" />
          인터뷰 추가
        </button>
      </div>

      {interviews.length === 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <Mic className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            인터뷰가 없습니다
          </h3>
          <p className="text-gray-500 mb-4">
            첫 번째 인터뷰를 추가하여 분석을 시작하세요
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700"
          >
            <Plus className="w-5 h-5" />
            인터뷰 추가
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {interviews.map((interview) => (
            <InterviewCard
              key={interview.id}
              interview={interview}
              projectId={projectId}
            />
          ))}
        </div>
      )}

      {/* 생성 모달 */}
      {showCreateModal && (
        <CreateInterviewModal
          projectId={projectId}
          onClose={() => setShowCreateModal(false)}
          onCreated={() => {
            setShowCreateModal(false)
            fetchData()
          }}
        />
      )}
    </div>
  )
}

function InterviewCard({
  interview,
  projectId,
}: {
  interview: Interview
  projectId: string
}) {
  const [showMenu, setShowMenu] = useState(false)

  const statusColors = {
    PENDING: 'bg-yellow-100 text-yellow-700',
    PROCESSING: 'bg-blue-100 text-blue-700',
    DONE: 'bg-green-100 text-green-700',
    FAILED: 'bg-red-100 text-red-700',
  }

  const statusLabels = {
    PENDING: '대기 중',
    PROCESSING: '처리 중',
    DONE: '완료',
    FAILED: '실패',
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h3 className="font-semibold text-gray-900">{interview.title}</h3>
            <span
              className={cn(
                'px-2 py-0.5 text-xs rounded-full',
                statusColors[interview.status]
              )}
            >
              {statusLabels[interview.status]}
            </span>
            {interview.participantCode && (
              <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-600 rounded-full">
                {interview.participantCode}
              </span>
            )}
          </div>

          {interview.description && (
            <p className="text-sm text-gray-500 mb-3">{interview.description}</p>
          )}

          <div className="flex items-center gap-4 text-sm text-gray-500">
            <span className="flex items-center gap-1">
              <FileText className="w-4 h-4" />
              세그먼트 {interview._count.segments}개
            </span>
            {interview.duration && (
              <span>
                {Math.floor(interview.duration / 60)}분{' '}
                {interview.duration % 60}초
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {interview.status === 'DONE' && (
            <Link
              href={`/projects/${projectId}/workspace?interview=${interview.id}`}
              className="flex items-center gap-2 px-3 py-1.5 bg-teal-600 text-white text-sm rounded-lg hover:bg-teal-700"
            >
              <Code2 className="w-4 h-4" />
              코딩
            </Link>
          )}

          {interview.status === 'PENDING' && !interview.audioUrl && (
            <Link
              href={`/projects/${projectId}/interviews/${interview.id}/upload`}
              className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 text-gray-700 text-sm rounded-lg hover:bg-gray-200"
            >
              <Upload className="w-4 h-4" />
              업로드
            </Link>
          )}

          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="p-1.5 hover:bg-gray-100 rounded"
            >
              <MoreVertical className="w-5 h-5 text-gray-400" />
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

      if (res.ok) {
        onCreated()
      }
    } catch (error) {
      console.error('Failed to create interview:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg w-full max-w-md p-6">
        <h2 className="text-lg font-semibold mb-4">새 인터뷰</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              제목 *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              placeholder="예: 1차 인터뷰"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              참여자 코드
            </label>
            <input
              type="text"
              value={participantCode}
              onChange={(e) => setParticipantCode(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              placeholder="예: P01"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              설명
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={loading || !title}
              className="px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50"
            >
              {loading ? '생성 중...' : '생성'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
