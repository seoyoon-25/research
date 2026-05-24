'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  Plus,
  FolderOpen,
  Mic,
  Video,
  MoreVertical,
  Trash2,
  Calendar,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface Project {
  id: string
  name: string
  description: string | null
  module: 'INTERVIEW' | 'YOUTUBE'
  methodology: string | null
  createdAt: string
  updatedAt: string
  _count: {
    interviews: number
    codes: number
    memos: number
    youtubeVideos: number
  }
}

interface ProjectsResponse {
  data: Project[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [moduleFilter, setModuleFilter] = useState<'all' | 'INTERVIEW' | 'YOUTUBE'>('all')

  useEffect(() => {
    fetchProjects()
  }, [moduleFilter])

  async function fetchProjects() {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (moduleFilter !== 'all') {
        params.set('module', moduleFilter)
      }
      const res = await fetch(`/api/projects?${params}`)
      const json: ProjectsResponse = await res.json()
      setProjects(json.data || [])
    } catch (error) {
      console.error('Failed to fetch projects:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* 헤더 */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">프로젝트</h1>
          <p className="mt-1 text-sm text-gray-500">
            질적 연구 프로젝트를 관리하세요
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          새 프로젝트
        </button>
      </div>

      {/* 필터 탭 */}
      <div className="flex gap-2 mb-6">
        {(['all', 'INTERVIEW', 'YOUTUBE'] as const).map((filter) => (
          <button
            key={filter}
            onClick={() => setModuleFilter(filter)}
            className={cn(
              'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
              moduleFilter === filter
                ? 'bg-teal-100 text-teal-700'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            )}
          >
            {filter === 'all' && '전체'}
            {filter === 'INTERVIEW' && '인터뷰'}
            {filter === 'YOUTUBE' && '유튜브'}
          </button>
        ))}
      </div>

      {/* 프로젝트 그리드 */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white rounded-lg border border-gray-200 p-6 animate-pulse"
            >
              <div className="h-6 bg-gray-200 rounded w-3/4 mb-4" />
              <div className="h-4 bg-gray-200 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="text-center py-12">
          <FolderOpen className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            프로젝트가 없습니다
          </h3>
          <p className="text-gray-500 mb-4">
            새 프로젝트를 만들어 연구를 시작하세요
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700"
          >
            <Plus className="w-5 h-5" />
            새 프로젝트 만들기
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} onDelete={fetchProjects} />
          ))}
        </div>
      )}

      {/* 생성 모달 */}
      {showCreateModal && (
        <CreateProjectModal
          onClose={() => setShowCreateModal(false)}
          onCreated={() => {
            setShowCreateModal(false)
            fetchProjects()
          }}
        />
      )}
    </div>
  )
}

function ProjectCard({
  project,
  onDelete,
}: {
  project: Project
  onDelete: () => void
}) {
  const [showMenu, setShowMenu] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    if (!confirm('정말 삭제하시겠습니까?')) return
    setDeleting(true)
    try {
      await fetch(`/api/projects/${project.id}`, { method: 'DELETE' })
      onDelete()
    } catch (error) {
      console.error('Failed to delete project:', error)
    } finally {
      setDeleting(false)
    }
  }

  const dataCount =
    project.module === 'INTERVIEW'
      ? project._count.interviews
      : project._count.youtubeVideos

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start mb-4">
        <div
          className={cn(
            'p-2 rounded-lg',
            project.module === 'INTERVIEW' ? 'bg-teal-100' : 'bg-red-100'
          )}
        >
          {project.module === 'INTERVIEW' ? (
            <Mic className="w-5 h-5 text-teal-600" />
          ) : (
            <Video className="w-5 h-5 text-red-600" />
          )}
        </div>
        <div className="relative">
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="p-1 hover:bg-gray-100 rounded"
          >
            <MoreVertical className="w-5 h-5 text-gray-400" />
          </button>
          {showMenu && (
            <div className="absolute right-0 mt-1 w-32 bg-white rounded-lg shadow-lg border border-gray-200 z-10">
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" />
                삭제
              </button>
            </div>
          )}
        </div>
      </div>

      <Link href={`/projects/${project.id}`}>
        <h3 className="font-semibold text-gray-900 mb-2 hover:text-teal-600">
          {project.name}
        </h3>
      </Link>

      {project.description && (
        <p className="text-sm text-gray-500 mb-4 line-clamp-2">
          {project.description}
        </p>
      )}

      <div className="flex items-center justify-between text-sm text-gray-500">
        <div className="flex items-center gap-4">
          <span>
            {project.module === 'INTERVIEW' ? '인터뷰' : '영상'} {dataCount}개
          </span>
          <span>코드 {project._count.codes}개</span>
        </div>
        <div className="flex items-center gap-1">
          <Calendar className="w-4 h-4" />
          {new Date(project.updatedAt).toLocaleDateString('ko-KR')}
        </div>
      </div>
    </div>
  )
}

function CreateProjectModal({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: () => void
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [module, setModule] = useState<'INTERVIEW' | 'YOUTUBE'>('INTERVIEW')
  const [methodology, setMethodology] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description, module, methodology }),
      })

      if (res.ok) {
        onCreated()
      }
    } catch (error) {
      console.error('Failed to create project:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg w-full max-w-md p-6">
        <h2 className="text-lg font-semibold mb-4">새 프로젝트</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              프로젝트 이름 *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              placeholder="예: 탈북민 정착 경험 연구"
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
              placeholder="프로젝트에 대한 간단한 설명"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              모듈 유형
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  value="INTERVIEW"
                  checked={module === 'INTERVIEW'}
                  onChange={(e) => setModule(e.target.value as 'INTERVIEW')}
                  className="text-teal-600"
                />
                <Mic className="w-4 h-4" />
                인터뷰
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  value="YOUTUBE"
                  checked={module === 'YOUTUBE'}
                  onChange={(e) => setModule(e.target.value as 'YOUTUBE')}
                  className="text-teal-600"
                />
                <Video className="w-4 h-4" />
                유튜브
              </label>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              연구 방법론
            </label>
            <input
              type="text"
              value={methodology}
              onChange={(e) => setMethodology(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              placeholder="예: 근거이론, 현상학적 연구"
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
              disabled={loading || !name}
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
