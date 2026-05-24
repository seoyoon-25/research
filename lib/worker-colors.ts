/**
 * 작업자 색상 관리
 * - 사용자 ID 기반 일관된 색상 할당
 * - 내 코딩 vs 다른 작업자 코딩 시각적 구분
 */

// 작업자 색상 팔레트 (최대 8명)
export const WORKER_COLORS = [
  { hex: '#1D9E75', name: 'teal' },
  { hex: '#534AB7', name: 'purple' },
  { hex: '#D85A30', name: 'coral' },
  { hex: '#BA7517', name: 'amber' },
  { hex: '#2563EB', name: 'blue' },
  { hex: '#DC2626', name: 'red' },
  { hex: '#059669', name: 'emerald' },
  { hex: '#7C3AED', name: 'violet' },
] as const

/**
 * 사용자 ID 기반 색상 인덱스 계산
 * 동일한 ID는 항상 같은 색상 반환
 */
export function getUserColorIndex(userId: string): number {
  let hash = 0
  for (let i = 0; i < userId.length; i++) {
    const char = userId.charCodeAt(i)
    hash = (hash << 5) - hash + char
    hash = hash & hash // 32bit 정수로 변환
  }
  return Math.abs(hash) % WORKER_COLORS.length
}

/**
 * 사용자 ID에 해당하는 색상 가져오기
 */
export function getWorkerColor(userId: string): string {
  const index = getUserColorIndex(userId)
  return WORKER_COLORS[index].hex
}

/**
 * 코드 적용 스타일 생성
 * @param codeColor 코드 자체 색상 (있으면 우선)
 * @param workerId 작업자 ID
 * @param currentUserId 현재 로그인한 사용자 ID
 * @param isMyWork 내 작업인지 여부
 */
export function getCodeApplicationStyle(
  codeColor: string | null,
  workerId: string,
  currentUserId: string
): {
  backgroundColor: string
  color: string
  opacity: number
} {
  const baseColor = codeColor || getWorkerColor(workerId)
  const isMyWork = workerId === currentUserId

  return {
    backgroundColor: `${baseColor}${isMyWork ? '30' : '15'}`, // 30% 또는 15% 투명도
    color: baseColor,
    opacity: isMyWork ? 1 : 0.7,
  }
}

/**
 * 세그먼트 하이라이트 색상 (코드 적용 시)
 */
export function getSegmentHighlightStyle(
  codeApplications: Array<{
    code: { color: string | null }
    user: { id: string }
  }>,
  currentUserId: string
): {
  borderLeftColor?: string
  borderLeftWidth?: string
} {
  if (codeApplications.length === 0) return {}

  // 내 코딩이 있으면 진한 보더, 없으면 연한 보더
  const myApplication = codeApplications.find((app) => app.user.id === currentUserId)

  if (myApplication) {
    const color = myApplication.code.color || getWorkerColor(currentUserId)
    return {
      borderLeftColor: color,
      borderLeftWidth: '4px',
    }
  }

  // 다른 사람 코딩만 있는 경우
  const firstApp = codeApplications[0]
  const color = firstApp.code.color || getWorkerColor(firstApp.user.id)
  return {
    borderLeftColor: `${color}60`, // 60% 투명도
    borderLeftWidth: '3px',
  }
}

/**
 * 작업자 아바타 색상
 */
export function getWorkerAvatarStyle(userId: string): {
  backgroundColor: string
  color: string
} {
  const color = getWorkerColor(userId)
  return {
    backgroundColor: `${color}20`,
    color: color,
  }
}
