'use client'

import { useState, ReactNode } from 'react'
import { GripVertical } from 'lucide-react'

interface WorkspaceLayoutProps {
  leftPane: ReactNode
  rightPane: ReactNode
  bottomPane?: ReactNode
}

export default function WorkspaceLayout({
  leftPane,
  rightPane,
  bottomPane,
}: WorkspaceLayoutProps) {
  const [leftWidth, setLeftWidth] = useState(60) // 퍼센트

  const handleResize = (e: React.MouseEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const startWidth = leftWidth

    const onMouseMove = (e: MouseEvent) => {
      const container = document.getElementById('workspace-container')
      if (!container) return

      const containerWidth = container.offsetWidth
      const deltaX = e.clientX - startX
      const deltaPercent = (deltaX / containerWidth) * 100
      const newWidth = Math.min(Math.max(startWidth + deltaPercent, 30), 70)
      setLeftWidth(newWidth)
    }

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
  }

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      {/* 메인 분할 영역 */}
      <div id="workspace-container" className="flex-1 flex overflow-hidden">
        {/* 왼쪽 패널: 전사본 */}
        <div
          className="bg-white border-r border-gray-200 overflow-hidden flex flex-col"
          style={{ width: `${leftWidth}%` }}
        >
          {leftPane}
        </div>

        {/* 리사이저 */}
        <div
          className="w-1 bg-gray-200 hover:bg-teal-500 cursor-col-resize flex items-center justify-center group transition-colors"
          onMouseDown={handleResize}
        >
          <GripVertical className="w-4 h-4 text-gray-400 group-hover:text-white transition-colors" />
        </div>

        {/* 오른쪽 패널: 코드북 */}
        <div
          className="bg-white overflow-hidden flex flex-col"
          style={{ width: `${100 - leftWidth}%` }}
        >
          {rightPane}
        </div>
      </div>

      {/* 하단 패널: 오디오 플레이어 */}
      {bottomPane && (
        <div className="border-t border-gray-200 bg-white">{bottomPane}</div>
      )}
    </div>
  )
}

// 레거시 호환을 위한 useWorkspace 훅 (zustand로 이전)
// 기존 코드에서 useWorkspace를 사용하던 곳이 있으면 여기서 내보내기
export { useAudioStore as useWorkspace } from '@/lib/stores/audio-store'
