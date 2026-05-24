/**
 * 클로바노트 txt 내보내기 형식 파서
 *
 * 형식 예시:
 * [화자 1] 00:00
 * 안녕하세요 오늘 인터뷰에 참여해 주셔서 감사합니다
 *
 * [화자 2] 00:15
 * 네 감사합니다
 */

export interface ParsedSegment {
  speakerLabel: string // "화자 1", "화자 2" 등
  startTime: number // seconds
  text: string
}

/**
 * 시간 문자열을 초로 변환
 * @param timeStr "MM:SS" 또는 "HH:MM:SS" 형식
 */
function parseTimeToSeconds(timeStr: string): number {
  const parts = timeStr.split(':').map(Number)

  if (parts.length === 2) {
    // MM:SS
    return parts[0] * 60 + parts[1]
  } else if (parts.length === 3) {
    // HH:MM:SS
    return parts[0] * 3600 + parts[1] * 60 + parts[2]
  }

  return 0
}

/**
 * 클로바노트 텍스트를 파싱하여 세그먼트 배열 반환
 * @param text 클로바노트 내보내기 텍스트
 */
export function parseClovaNote(text: string): ParsedSegment[] {
  const segments: ParsedSegment[] = []

  // 정규식: [화자 N] MM:SS 또는 [화자 N] HH:MM:SS
  // 화자 라벨과 시간을 캡처
  const headerPattern = /\[화자\s*(\d+)\]\s*(\d{1,2}:\d{2}(?::\d{2})?)/g

  // 모든 헤더 매치 찾기
  const headers: { speakerLabel: string; startTime: number; endIndex: number }[] = []
  let match: RegExpExecArray | null

  while ((match = headerPattern.exec(text)) !== null) {
    headers.push({
      speakerLabel: `화자 ${match[1]}`,
      startTime: parseTimeToSeconds(match[2]),
      endIndex: match.index + match[0].length,
    })
  }

  // 각 헤더 사이의 텍스트 추출
  for (let i = 0; i < headers.length; i++) {
    const currentHeader = headers[i]
    const nextHeader = headers[i + 1]

    // 현재 헤더 끝부터 다음 헤더 시작(또는 텍스트 끝)까지의 텍스트
    const textStart = currentHeader.endIndex
    const textEnd = nextHeader
      ? text.lastIndexOf('[화자', nextHeader.endIndex)
      : text.length

    const segmentText = text.slice(textStart, textEnd).trim()

    if (segmentText) {
      segments.push({
        speakerLabel: currentHeader.speakerLabel,
        startTime: currentHeader.startTime,
        text: segmentText,
      })
    }
  }

  return segments
}

/**
 * 세그먼트 배열에서 고유 화자 라벨 추출
 * @param segments 파싱된 세그먼트 배열
 */
export function extractSpeakerLabels(segments: ParsedSegment[]): string[] {
  const labelsSet = new Set(segments.map((s) => s.speakerLabel))
  return Array.from(labelsSet)
}

/**
 * 화자 라벨을 DB 저장용 레이블로 변환
 * "화자 1" → "SPEAKER_01"
 */
export function toSpeakerDbLabel(speakerLabel: string): string {
  const match = speakerLabel.match(/화자\s*(\d+)/)
  if (match) {
    return `SPEAKER_${match[1].padStart(2, '0')}`
  }
  return 'SPEAKER_00'
}
