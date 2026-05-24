/**
 * 오디오 플레이어 전역 상태 (Zustand)
 * - 현재 재생 시간, 재생 상태, 선택된 세그먼트 등 관리
 */

import { create } from 'zustand'

interface AudioState {
  // 재생 상태
  currentTime: number
  duration: number
  isPlaying: boolean
  playbackRate: number
  volume: number
  isMuted: boolean

  // 선택 상태
  selectedSegmentId: string | null
  activeCodeId: string | null

  // 액션
  setCurrentTime: (time: number) => void
  setDuration: (duration: number) => void
  setIsPlaying: (isPlaying: boolean) => void
  togglePlay: () => void
  setPlaybackRate: (rate: number) => void
  setVolume: (volume: number) => void
  toggleMute: () => void
  seekTo: (time: number) => void
  skip: (seconds: number) => void
  setSelectedSegmentId: (id: string | null) => void
  setActiveCodeId: (id: string | null) => void
}

export const useAudioStore = create<AudioState>((set, get) => ({
  // 초기값
  currentTime: 0,
  duration: 0,
  isPlaying: false,
  playbackRate: 1,
  volume: 1,
  isMuted: false,
  selectedSegmentId: null,
  activeCodeId: null,

  // 액션
  setCurrentTime: (time) => set({ currentTime: time }),
  setDuration: (duration) => set({ duration }),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  togglePlay: () => set((state) => ({ isPlaying: !state.isPlaying })),
  setPlaybackRate: (rate) => set({ playbackRate: rate }),
  setVolume: (volume) => set({ volume, isMuted: false }),
  toggleMute: () => set((state) => ({ isMuted: !state.isMuted })),

  seekTo: (time) => {
    const { duration } = get()
    const clampedTime = Math.max(0, Math.min(time, duration))
    set({ currentTime: clampedTime, isPlaying: true })
  },

  skip: (seconds) => {
    const { currentTime, duration } = get()
    const newTime = Math.max(0, Math.min(currentTime + seconds, duration))
    set({ currentTime: newTime })
  },

  setSelectedSegmentId: (id) => set({ selectedSegmentId: id }),
  setActiveCodeId: (id) => set({ activeCodeId: id }),
}))

// 재생 속도 옵션
export const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const

// 다음 재생 속도 가져오기
export function getNextPlaybackRate(current: number): number {
  const currentIndex = PLAYBACK_RATES.indexOf(current as typeof PLAYBACK_RATES[number])
  const nextIndex = (currentIndex + 1) % PLAYBACK_RATES.length
  return PLAYBACK_RATES[nextIndex]
}
