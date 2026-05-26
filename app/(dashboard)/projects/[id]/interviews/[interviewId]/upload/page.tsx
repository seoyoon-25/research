'use client'

import { useState, useRef, useCallback } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  Upload,
  Mic,
  FileAudio,
  CheckCircle,
  XCircle,
  Loader2,
  Info,
  ChevronRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'

export default function UploadPage({ params }: { params: { id: string; interviewId: string } }) {
  const { id: projectId, interviewId } = params
  const [file, setFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState<'idle' | 'uploading' | 'transcribing' | 'done' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const ACCEPTED = ['audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/m4a', 'audio/ogg', 'audio/flac', 'audio/aac', 'audio/mp4']
  const MAX_SIZE_MB = 200

  function handleFileSelect(selected: File) {
    if (!ACCEPTED.includes(selected.type) && !selected.name.match(/\.(mp3|wav|m4a|ogg|flac|aac)$/i)) {
      setError('지원하지 않는 파일 형식입니다. MP3, WAV, M4A, OGG, FLAC, AAC를 사용하세요.')
      return
    }
    if (selected.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`파일 크기가 너무 큽니다. ${MAX_SIZE_MB}MB 이하만 가능합니다.`)
      return
    }
    setError(null)
    setFile(selected)
    setProgress('idle')
  }

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) handleFileSelect(f)
  }, [])

  async function handleUpload() {
    if (!file) return
    setUploading(true)
    setError(null)
    setProgress('uploading')

    try {
      const formData = new FormData()
      formData.append('audio', file)

      const uploadRes = await fetch(`/api/interviews/${interviewId}/upload`, {
        method: 'POST',
        body: formData,
      })

      if (!uploadRes.ok) {
        const json = await uploadRes.json()
        throw new Error(json.error || '업로드에 실패했습니다')
      }

      setProgress('transcribing')

      // 전사 상태 폴링
      let attempts = 0
      while (attempts < 60) {
        await new Promise((r) => setTimeout(r, 3000))
        const statusRes = await fetch(`/api/interviews/${interviewId}`)
        if (statusRes.ok) {
          const json = await statusRes.json()
          const status = json.data?.status
          if (status === 'DONE') {
            setProgress('done')
            break
          } else if (status === 'FAILED') {
            throw new Error('전사에 실패했습니다. 파일을 확인하고 다시 시도하세요.')
          }
        }
        attempts++
      }

      if (attempts >= 60) {
        throw new Error('전사 시간이 초과되었습니다. 잠시 후 다시 확인하세요.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '오류가 발생했습니다')
      setProgress('error')
    } finally {
      setUploading(false)
    }
  }

  function formatSize(bytes: number): string {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      {/* 브레드크럼 */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/projects" className="hover:text-gray-700">프로젝트</Link>
        <ChevronRight className="w-4 h-4" />
        <Link href={`/projects/${projectId}`} className="hover:text-gray-700">프로젝트 홈</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-gray-900">오디오 업로드</span>
      </div>

      <div className="flex items-center gap-3 mb-8">
        <Link href={`/projects/${projectId}`} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-gray-900">오디오 업로드</h1>
          <p className="text-sm text-gray-500">AI가 자동으로 전사합니다 (Whisper)</p>
        </div>
      </div>

      {/* 완료 상태 */}
      {progress === 'done' && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-6 text-center mb-6">
          <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
          <h2 className="text-base font-semibold text-green-900 mb-2">전사 완료!</h2>
          <p className="text-sm text-green-700 mb-4">
            인터뷰가 성공적으로 전사되었습니다. 이제 코딩을 시작할 수 있습니다.
          </p>
          <Link
            href={`/projects/${projectId}/workspace?interview=${interviewId}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-600 text-white text-sm rounded-lg hover:bg-teal-700 font-medium transition-colors"
          >
            코딩 시작하기
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* 처리 중 상태 */}
      {(progress === 'uploading' || progress === 'transcribing') && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 text-center mb-6">
          <Loader2 className="w-10 h-10 text-blue-500 mx-auto mb-3 animate-spin" />
          <h2 className="text-base font-semibold text-blue-900 mb-1">
            {progress === 'uploading' ? '업로드 중...' : 'AI 전사 중...'}
          </h2>
          <p className="text-sm text-blue-600">
            {progress === 'uploading'
              ? '파일을 서버에 업로드하고 있습니다'
              : '음성을 텍스트로 변환하고 있습니다. 파일 길이에 따라 수 분이 소요될 수 있습니다.'}
          </p>
        </div>
      )}

      {/* 업로드 영역 */}
      {progress !== 'done' && progress !== 'uploading' && progress !== 'transcribing' && (
        <>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current?.click()}
            className={cn(
              'border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all',
              dragging ? 'border-teal-400 bg-teal-50' : 'border-gray-300 hover:border-teal-400 hover:bg-gray-50',
              file && 'border-green-400 bg-green-50'
            )}
          >
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              accept=".mp3,.wav,.m4a,.ogg,.flac,.aac"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileSelect(f) }}
            />

            {file ? (
              <>
                <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <FileAudio className="w-7 h-7 text-green-600" />
                </div>
                <p className="font-semibold text-gray-900 mb-1">{file.name}</p>
                <p className="text-sm text-gray-500">{formatSize(file.size)}</p>
                <p className="text-xs text-green-600 mt-2">클릭하여 다른 파일 선택</p>
              </>
            ) : (
              <>
                <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Upload className="w-7 h-7 text-gray-400" />
                </div>
                <p className="text-base font-medium text-gray-700 mb-1">파일을 드래그하거나 클릭하여 선택</p>
                <p className="text-sm text-gray-400">MP3, WAV, M4A, OGG, FLAC, AAC · 최대 {MAX_SIZE_MB}MB</p>
              </>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          {/* 안내 */}
          <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-amber-800 space-y-1">
                <p className="font-medium">북한이탈주민 인터뷰 팁</p>
                <ul className="list-disc list-inside text-xs space-y-1 text-amber-700">
                  <li>화자가 여러 명일 경우 AI가 자동으로 화자를 구분합니다</li>
                  <li>북한 방언은 AI가 출신 지역을 표시합니다</li>
                  <li>노이즈가 많을 경우 전사 정확도가 낮아질 수 있습니다</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="flex gap-3 mt-6">
            <Link
              href={`/projects/${projectId}`}
              className="flex-1 px-4 py-2.5 text-sm text-center text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              취소
            </Link>
            <button
              onClick={handleUpload}
              disabled={!file || uploading}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-600 text-white text-sm rounded-lg hover:bg-teal-700 disabled:opacity-50 font-medium transition-colors"
            >
              <Mic className="w-4 h-4" />
              AI 전사 시작
            </button>
          </div>
        </>
      )}
    </div>
  )
}
