'use client'

import { useRef, useEffect, useCallback } from 'react'
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Rewind,
  FastForward,
} from 'lucide-react'
import { useAudioStore, PLAYBACK_RATES, getNextPlaybackRate } from '@/lib/stores/audio-store'
import { formatTime } from '@/lib/utils'

interface AudioPlayerProps {
  audioUrl: string
  onTimeUpdate?: (time: number) => void
}

export default function AudioPlayer({ audioUrl, onTimeUpdate }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const isSeekingRef = useRef(false)

  const {
    currentTime,
    duration,
    isPlaying,
    playbackRate,
    volume,
    isMuted,
    setCurrentTime,
    setDuration,
    setIsPlaying,
    togglePlay,
    setPlaybackRate,
    setVolume,
    toggleMute,
  } = useAudioStore()

  // 오디오 이벤트 핸들러
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const handleLoadedMetadata = () => {
      setDuration(audio.duration)
    }

    const handleTimeUpdate = () => {
      if (!isSeekingRef.current) {
        setCurrentTime(audio.currentTime)
        onTimeUpdate?.(audio.currentTime)
      }
    }

    const handleEnded = () => {
      setIsPlaying(false)
    }

    const handlePlay = () => {
      setIsPlaying(true)
    }

    const handlePause = () => {
      setIsPlaying(false)
    }

    audio.addEventListener('loadedmetadata', handleLoadedMetadata)
    audio.addEventListener('timeupdate', handleTimeUpdate)
    audio.addEventListener('ended', handleEnded)
    audio.addEventListener('play', handlePlay)
    audio.addEventListener('pause', handlePause)

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata)
      audio.removeEventListener('timeupdate', handleTimeUpdate)
      audio.removeEventListener('ended', handleEnded)
      audio.removeEventListener('play', handlePlay)
      audio.removeEventListener('pause', handlePause)
    }
  }, [setCurrentTime, setDuration, setIsPlaying, onTimeUpdate])

  // 재생/일시정지 동기화
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    if (isPlaying) {
      audio.play().catch(() => {
        setIsPlaying(false)
      })
    } else {
      audio.pause()
    }
  }, [isPlaying, setIsPlaying])

  // 볼륨 동기화
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    audio.volume = isMuted ? 0 : volume
  }, [volume, isMuted])

  // 재생 속도 동기화
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    audio.playbackRate = playbackRate
  }, [playbackRate])

  // 외부에서 currentTime 변경 시 동기화 (seekTo 호출 등)
  useEffect(() => {
    const audio = audioRef.current
    if (!audio || isSeekingRef.current) return

    // zustand에서 seekTo로 변경된 경우만 동기화
    if (Math.abs(audio.currentTime - currentTime) > 0.5) {
      audio.currentTime = currentTime
    }
  }, [currentTime])

  const skip = useCallback((seconds: number) => {
    const audio = audioRef.current
    if (!audio) return

    const newTime = Math.max(0, Math.min(audio.currentTime + seconds, audio.duration || 0))
    audio.currentTime = newTime
    setCurrentTime(newTime)
  }, [setCurrentTime])

  const handleProgressClick = (e: React.MouseEvent) => {
    const progressBar = progressRef.current
    const audio = audioRef.current
    if (!progressBar || !audio) return

    const rect = progressBar.getBoundingClientRect()
    const x = e.clientX - rect.left
    const percentage = x / rect.width
    const newTime = percentage * (audio.duration || 0)

    isSeekingRef.current = true
    audio.currentTime = newTime
    setCurrentTime(newTime)
    setTimeout(() => {
      isSeekingRef.current = false
    }, 100)
  }

  const cyclePlaybackRate = () => {
    const nextRate = getNextPlaybackRate(playbackRate)
    setPlaybackRate(nextRate)
  }

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0

  return (
    <div className="px-4 py-3">
      <audio ref={audioRef} src={audioUrl} preload="metadata" />

      <div className="flex items-center gap-4">
        {/* 컨트롤 버튼 */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => skip(-10)}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            title="10초 뒤로"
          >
            <Rewind className="w-5 h-5 text-gray-600" />
          </button>

          <button
            onClick={() => skip(-5)}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            title="5초 뒤로"
          >
            <SkipBack className="w-5 h-5 text-gray-600" />
          </button>

          <button
            onClick={togglePlay}
            className="p-3 bg-teal-600 hover:bg-teal-700 rounded-full text-white transition-colors"
          >
            {isPlaying ? (
              <Pause className="w-6 h-6" />
            ) : (
              <Play className="w-6 h-6 ml-0.5" />
            )}
          </button>

          <button
            onClick={() => skip(5)}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            title="5초 앞으로"
          >
            <SkipForward className="w-5 h-5 text-gray-600" />
          </button>

          <button
            onClick={() => skip(10)}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            title="10초 앞으로"
          >
            <FastForward className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* 시간 표시 */}
        <div className="text-sm text-gray-600 min-w-[100px] tabular-nums">
          {formatTime(currentTime)} / {formatTime(duration)}
        </div>

        {/* 프로그레스 바 */}
        <div
          ref={progressRef}
          className="flex-1 h-2 bg-gray-200 rounded-full cursor-pointer group"
          onClick={handleProgressClick}
        >
          <div
            className="h-full bg-teal-600 rounded-full relative transition-all"
            style={{ width: `${progress}%` }}
          >
            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-4 h-4 bg-teal-600 rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow" />
          </div>
        </div>

        {/* 재생 속도 */}
        <button
          onClick={cyclePlaybackRate}
          className="px-2 py-1 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded min-w-[50px] transition-colors"
          title={`재생 속도: ${PLAYBACK_RATES.join(', ')}`}
        >
          {playbackRate}x
        </button>

        {/* 볼륨 */}
        <div className="flex items-center gap-2">
          <button
            onClick={toggleMute}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-5 h-5 text-gray-600" />
            ) : (
              <Volume2 className="w-5 h-5 text-gray-600" />
            )}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.1"
            value={isMuted ? 0 : volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="w-20 h-2 accent-teal-600"
          />
        </div>
      </div>
    </div>
  )
}

// 세그먼트 클릭 시 해당 시간으로 이동하는 훅
export function useSeekToTime() {
  const seekTo = useAudioStore((state) => state.seekTo)
  return seekTo
}
