'use client'

import { useState } from 'react'
import {
  Plus,
  Search,
  ChevronRight,
  ChevronDown,
  Sparkles,
  Tag,
  MoreVertical,
  Edit2,
  Trash2,
  X,
} from 'lucide-react'
import { useWorkspace } from './WorkspaceLayout'
import { cn } from '@/lib/utils'

interface Code {
  id: string
  name: string
  description: string | null
  color: string | null
  level: 'OPEN' | 'AXIAL' | 'SELECTIVE'
  isAiSuggested: boolean
  parentId: string | null
  children?: Code[]
  _count?: {
    codeApplications: number
  }
}

interface AiSuggestion {
  name: string
  description: string
  confidence: number
}

interface CodePaneProps {
  codes: Code[]
  aiSuggestions?: AiSuggestion[]
  onCreateCode: (data: { name: string; description?: string; parentId?: string }) => Promise<void>
  onUpdateCode: (id: string, data: { name?: string; description?: string; color?: string }) => Promise<void>
  onDeleteCode: (id: string) => Promise<void>
  onAcceptSuggestion?: (suggestion: AiSuggestion) => Promise<void>
}

export default function CodePane({
  codes,
  aiSuggestions = [],
  onCreateCode,
  onUpdateCode,
  onDeleteCode,
  onAcceptSuggestion,
}: CodePaneProps) {
  const { activeCodeId, setActiveCodeId } = useWorkspace()
  const [searchQuery, setSearchQuery] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [expandedCodes, setExpandedCodes] = useState<Set<string>>(new Set())

  // 코드 계층 구조 구성
  const rootCodes = codes.filter((c) => !c.parentId)
  const getChildren = (parentId: string) => codes.filter((c) => c.parentId === parentId)

  // 검색 필터
  const filteredCodes = searchQuery
    ? codes.filter((c) =>
        c.name.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : rootCodes

  const toggleExpand = (codeId: string) => {
    const newExpanded = new Set(expandedCodes)
    if (newExpanded.has(codeId)) {
      newExpanded.delete(codeId)
    } else {
      newExpanded.add(codeId)
    }
    setExpandedCodes(newExpanded)
  }

  const handleCodeClick = (code: Code) => {
    if (activeCodeId === code.id) {
      setActiveCodeId(null)
    } else {
      setActiveCodeId(code.id)
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* 헤더 */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
        <h2 className="font-semibold text-gray-900">코드북</h2>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-1 px-3 py-1.5 text-sm bg-teal-600 text-white rounded-lg hover:bg-teal-700"
        >
          <Plus className="w-4 h-4" />
          코드
        </button>
      </div>

      {/* 검색 */}
      <div className="px-4 py-2 border-b border-gray-100">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="코드 검색..."
            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>
      </div>

      {/* AI 제안 */}
      {aiSuggestions.length > 0 && (
        <div className="px-4 py-3 border-b border-gray-100 bg-purple-50/50">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="w-4 h-4 text-purple-600" />
            <span className="text-sm font-medium text-purple-900">AI 제안</span>
          </div>
          <div className="space-y-2">
            {aiSuggestions.slice(0, 3).map((suggestion, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-2 bg-white rounded-lg border border-purple-200"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900">
                      {suggestion.name}
                    </span>
                    <span className="text-xs text-purple-600">
                      {Math.round(suggestion.confidence * 100)}%
                    </span>
                  </div>
                  {suggestion.description && (
                    <p className="text-xs text-gray-500 mt-0.5">
                      {suggestion.description}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => onAcceptSuggestion?.(suggestion)}
                  className="p-1.5 text-purple-600 hover:bg-purple-100 rounded"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 활성 코드 표시 */}
      {activeCodeId && (
        <div className="px-4 py-2 bg-yellow-50 border-b border-yellow-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-yellow-600" />
              <span className="text-sm text-yellow-800">
                코드 적용 모드: {codes.find((c) => c.id === activeCodeId)?.name}
              </span>
            </div>
            <button
              onClick={() => setActiveCodeId(null)}
              className="p-1 hover:bg-yellow-100 rounded"
            >
              <X className="w-4 h-4 text-yellow-600" />
            </button>
          </div>
          <p className="text-xs text-yellow-700 mt-1">
            세그먼트를 클릭하면 이 코드가 적용됩니다
          </p>
        </div>
      )}

      {/* 코드 목록 */}
      <div className="flex-1 overflow-y-auto px-4 py-2">
        {filteredCodes.length === 0 ? (
          <div className="text-center py-8">
            <Tag className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-sm text-gray-500">코드가 없습니다</p>
          </div>
        ) : (
          <div className="space-y-1">
            {filteredCodes.map((code) => (
              <CodeItem
                key={code.id}
                code={code}
                level={0}
                isActive={activeCodeId === code.id}
                isExpanded={expandedCodes.has(code.id)}
                onToggleExpand={() => toggleExpand(code.id)}
                onClick={() => handleCodeClick(code)}
                onUpdate={onUpdateCode}
                onDelete={onDeleteCode}
                getChildren={getChildren}
                activeCodeId={activeCodeId}
                expandedCodes={expandedCodes}
                toggleExpand={toggleExpand}
                handleCodeClick={handleCodeClick}
              />
            ))}
          </div>
        )}
      </div>

      {/* 생성 모달 */}
      {showCreateModal && (
        <CreateCodeModal
          onClose={() => setShowCreateModal(false)}
          onCreate={async (data) => {
            await onCreateCode(data)
            setShowCreateModal(false)
          }}
          parentCodes={codes.filter((c) => c.level !== 'SELECTIVE')}
        />
      )}
    </div>
  )
}

interface CodeItemProps {
  code: Code
  level: number
  isActive: boolean
  isExpanded: boolean
  onToggleExpand: () => void
  onClick: () => void
  onUpdate: (id: string, data: { name?: string; description?: string; color?: string }) => Promise<void>
  onDelete: (id: string) => Promise<void>
  getChildren: (parentId: string) => Code[]
  activeCodeId: string | null
  expandedCodes: Set<string>
  toggleExpand: (codeId: string) => void
  handleCodeClick: (code: Code) => void
}

function CodeItem({
  code,
  level,
  isActive,
  isExpanded,
  onToggleExpand,
  onClick,
  onUpdate,
  onDelete,
  getChildren,
  activeCodeId,
  expandedCodes,
  toggleExpand,
  handleCodeClick,
}: CodeItemProps) {
  const [showMenu, setShowMenu] = useState(false)
  const children = getChildren(code.id)
  const hasChildren = children.length > 0

  const levelColors = {
    OPEN: 'bg-teal-500',
    AXIAL: 'bg-purple-500',
    SELECTIVE: 'bg-orange-500',
  }

  return (
    <div style={{ marginLeft: `${level * 16}px` }}>
      <div
        className={cn(
          'group flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer',
          isActive ? 'bg-yellow-100' : 'hover:bg-gray-100'
        )}
      >
        {/* 확장 버튼 */}
        {hasChildren ? (
          <button
            onClick={(e) => {
              e.stopPropagation()
              onToggleExpand()
            }}
            className="p-0.5"
          >
            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-gray-400" />
            ) : (
              <ChevronRight className="w-4 h-4 text-gray-400" />
            )}
          </button>
        ) : (
          <div className="w-5" />
        )}

        {/* 코드 색상 */}
        <div
          className={cn('w-3 h-3 rounded-full', levelColors[code.level])}
          style={code.color ? { backgroundColor: code.color } : undefined}
        />

        {/* 코드 이름 */}
        <span
          onClick={onClick}
          className="flex-1 text-sm text-gray-900 truncate"
        >
          {code.name}
        </span>

        {/* AI 제안 표시 */}
        {code.isAiSuggested && (
          <Sparkles className="w-3 h-3 text-purple-500" />
        )}

        {/* 적용 횟수 */}
        {code._count?.codeApplications !== undefined && (
          <span className="text-xs text-gray-400">
            {code._count.codeApplications}
          </span>
        )}

        {/* 메뉴 */}
        <div className="relative">
          <button
            onClick={(e) => {
              e.stopPropagation()
              setShowMenu(!showMenu)
            }}
            className="p-1 opacity-0 group-hover:opacity-100 hover:bg-gray-200 rounded"
          >
            <MoreVertical className="w-4 h-4 text-gray-400" />
          </button>

          {showMenu && (
            <div className="absolute right-0 top-full mt-1 w-32 bg-white rounded-lg shadow-lg border border-gray-200 z-10">
              <button
                onClick={() => {
                  setShowMenu(false)
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                <Edit2 className="w-4 h-4" />
                수정
              </button>
              <button
                onClick={async () => {
                  await onDelete(code.id)
                  setShowMenu(false)
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" />
                삭제
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 자식 코드 */}
      {isExpanded && hasChildren && (
        <div className="mt-1">
          {children.map((child) => (
            <CodeItem
              key={child.id}
              code={child}
              level={level + 1}
              isActive={activeCodeId === child.id}
              isExpanded={expandedCodes.has(child.id)}
              onToggleExpand={() => toggleExpand(child.id)}
              onClick={() => handleCodeClick(child)}
              onUpdate={onUpdate}
              onDelete={onDelete}
              getChildren={getChildren}
              activeCodeId={activeCodeId}
              expandedCodes={expandedCodes}
              toggleExpand={toggleExpand}
              handleCodeClick={handleCodeClick}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function CreateCodeModal({
  onClose,
  onCreate,
  parentCodes,
}: {
  onClose: () => void
  onCreate: (data: { name: string; description?: string; parentId?: string }) => Promise<void>
  parentCodes: Code[]
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [parentId, setParentId] = useState<string>('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      await onCreate({
        name,
        description: description || undefined,
        parentId: parentId || undefined,
      })
    } catch (error) {
      console.error('Failed to create code:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg w-full max-w-md p-6">
        <h2 className="text-lg font-semibold mb-4">새 코드</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              코드명 *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              placeholder="예: 정착 어려움"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              설명
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              상위 코드
            </label>
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            >
              <option value="">없음 (최상위)</option>
              {parentCodes.map((code) => (
                <option key={code.id} value={code.id}>
                  {code.name}
                </option>
              ))}
            </select>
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
