/**
 * Anthropic Claude API 래퍼
 * - 화자 분리 및 출신 분류
 */

import Anthropic from '@anthropic-ai/sdk'
import { getAnthropicApiKey } from '@/lib/env'

// 지연 초기화로 빌드 시 API 키 없어도 에러 방지
let anthropic: Anthropic | null = null

function getAnthropic(): Anthropic {
  if (!anthropic) {
    const apiKey = getAnthropicApiKey()
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY가 설정되지 않았습니다')
    }
    anthropic = new Anthropic({ apiKey })
  }
  return anthropic
}

export type SpeakerRole = 'INTERVIEWER' | 'INTERVIEWEE'
export type SpeakerOrigin = 'SOUTH_KOREAN' | 'NORTH_KOREAN' | 'UNKNOWN'

export interface SpeakerClassification {
  segmentIndex: number
  speakerRole: SpeakerRole
  speakerOrigin: SpeakerOrigin
  speakerLabel: string // "화자 1", "화자 2" 등
  confidence: number
}

export interface DiarizationResult {
  speakers: {
    label: string
    role: SpeakerRole
    origin: SpeakerOrigin
    confidence: number
  }[]
  segments: SpeakerClassification[]
}

interface SegmentInput {
  index: number
  text: string
  startTime: number
}

/**
 * 전사된 세그먼트를 분석하여 화자 분리 및 출신 분류
 * @param segments 전사된 세그먼트 배열
 * @returns 화자 분류 결과
 */
export async function classifySpeakers(
  segments: SegmentInput[]
): Promise<DiarizationResult> {
  // 세그먼트가 너무 많으면 샘플링
  const maxSegments = 100
  const sampledSegments =
    segments.length > maxSegments
      ? sampleSegments(segments, maxSegments)
      : segments

  const segmentTexts = sampledSegments
    .map((s, i) => `[${i}] ${s.text}`)
    .join('\n')

  const prompt = `당신은 질적 연구 인터뷰 분석 전문가입니다. 아래 인터뷰 전사본을 분석해주세요.

## 분석 대상 세그먼트
${segmentTexts}

## 분석 요청
1. 각 세그먼트의 화자를 구분해주세요 (진행자/인터뷰이)
2. 인터뷰이의 출신을 분류해주세요 (남한/북한/미분류)
   - 북한 출신 판단 기준: 북한 특유의 억양/어휘 사용, 북한 경험 언급, 탈북 경험 언급
   - 남한 출신 판단 기준: 표준어 사용, 남한 경험/문화 언급
   - 판단이 어려우면 "미분류"로 표시

## 응답 형식 (JSON)
{
  "speakers": [
    {
      "label": "화자 1",
      "role": "INTERVIEWER" | "INTERVIEWEE",
      "origin": "SOUTH_KOREAN" | "NORTH_KOREAN" | "UNKNOWN",
      "confidence": 0.0-1.0
    }
  ],
  "segments": [
    {
      "segmentIndex": 0,
      "speakerLabel": "화자 1",
      "speakerRole": "INTERVIEWER" | "INTERVIEWEE",
      "speakerOrigin": "SOUTH_KOREAN" | "NORTH_KOREAN" | "UNKNOWN",
      "confidence": 0.0-1.0
    }
  ]
}

중요:
- 진행자(INTERVIEWER)는 대부분 남한 출신(SOUTH_KOREAN)입니다
- 인터뷰이(INTERVIEWEE)의 출신을 특히 신중하게 판단해주세요
- 확신이 없으면 confidence를 낮게, origin을 UNKNOWN으로 설정해주세요

JSON만 응답해주세요.`

  try {
    const response = await getAnthropic().messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    })

    // 응답에서 JSON 추출
    const content = response.content[0]
    if (content.type !== 'text') {
      throw new Error('Unexpected response type')
    }

    const jsonMatch = content.text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      throw new Error('No JSON found in response')
    }

    const result = JSON.parse(jsonMatch[0]) as DiarizationResult

    // 샘플링한 경우 전체 세그먼트에 결과 매핑
    if (segments.length > maxSegments) {
      return expandToAllSegments(result, segments, sampledSegments)
    }

    return result
  } catch (error) {
    console.error('Speaker classification failed:', error)

    // 실패 시 기본값 반환
    return {
      speakers: [
        {
          label: '화자 1',
          role: 'INTERVIEWER',
          origin: 'SOUTH_KOREAN',
          confidence: 0.5,
        },
        {
          label: '화자 2',
          role: 'INTERVIEWEE',
          origin: 'UNKNOWN',
          confidence: 0.5,
        },
      ],
      segments: segments.map((seg, i) => ({
        segmentIndex: seg.index,
        speakerLabel: i % 2 === 0 ? '화자 1' : '화자 2',
        speakerRole: i % 2 === 0 ? 'INTERVIEWER' : 'INTERVIEWEE',
        speakerOrigin: 'UNKNOWN',
        confidence: 0.3,
      })),
    }
  }
}

/**
 * 세그먼트 샘플링 (균등 분포)
 */
function sampleSegments(
  segments: SegmentInput[],
  maxCount: number
): SegmentInput[] {
  const step = Math.floor(segments.length / maxCount)
  const sampled: SegmentInput[] = []

  for (let i = 0; i < segments.length && sampled.length < maxCount; i += step) {
    sampled.push(segments[i])
  }

  return sampled
}

/**
 * 샘플링 결과를 전체 세그먼트에 확장
 */
function expandToAllSegments(
  result: DiarizationResult,
  allSegments: SegmentInput[],
  sampledSegments: SegmentInput[]
): DiarizationResult {
  // 샘플링된 세그먼트 인덱스 → 분류 결과 매핑
  const classificationMap = new Map<number, SpeakerClassification>()
  for (const classification of result.segments) {
    const sampledSeg = sampledSegments[classification.segmentIndex]
    if (sampledSeg) {
      classificationMap.set(sampledSeg.index, classification)
    }
  }

  // 모든 세그먼트에 가장 가까운 샘플의 분류 적용
  const expandedSegments: SpeakerClassification[] = allSegments.map((seg) => {
    // 정확히 매칭되는 분류가 있으면 사용
    if (classificationMap.has(seg.index)) {
      const match = classificationMap.get(seg.index)!
      return {
        ...match,
        segmentIndex: seg.index,
      }
    }

    // 없으면 가장 가까운 샘플의 분류 사용
    const entries = Array.from(classificationMap.entries())
    let closestClassification: SpeakerClassification | undefined
    let closestDistance = Infinity

    for (let i = 0; i < entries.length; i++) {
      const [sampledIndex, classification] = entries[i]
      const distance = Math.abs(seg.index - sampledIndex)
      if (distance < closestDistance) {
        closestDistance = distance
        closestClassification = classification
      }
    }

    if (closestClassification) {
      return {
        segmentIndex: seg.index,
        speakerLabel: closestClassification.speakerLabel,
        speakerRole: closestClassification.speakerRole,
        speakerOrigin: closestClassification.speakerOrigin,
        confidence: closestClassification.confidence * 0.8, // 추정치이므로 신뢰도 감소
      }
    }

    // 기본값
    return {
      segmentIndex: seg.index,
      speakerLabel: '화자 1',
      speakerRole: 'INTERVIEWEE' as SpeakerRole,
      speakerOrigin: 'UNKNOWN' as SpeakerOrigin,
      confidence: 0.3,
    }
  })

  return {
    speakers: result.speakers,
    segments: expandedSegments,
  }
}

/**
 * 특정 텍스트의 북한 출신 여부 분석
 * @param text 분석할 텍스트
 * @returns 출신 분류 및 신뢰도
 */
export async function analyzeOrigin(
  text: string
): Promise<{ origin: SpeakerOrigin; confidence: number; reasoning: string }> {
  const prompt = `다음 텍스트를 분석하여 화자의 출신을 판단해주세요.

텍스트: "${text}"

판단 기준:
- 북한 출신: 북한 특유 어휘(령도자, 조선, 공화국 등), 북한식 발음/억양 표현, 북한 경험 직접 언급
- 남한 출신: 표준어 사용, 남한 문화/경험 언급
- 미분류: 판단 근거 부족

응답 형식 (JSON):
{
  "origin": "SOUTH_KOREAN" | "NORTH_KOREAN" | "UNKNOWN",
  "confidence": 0.0-1.0,
  "reasoning": "판단 근거 설명"
}

JSON만 응답해주세요.`

  try {
    const response = await getAnthropic().messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 500,
      messages: [{ role: 'user', content: prompt }],
    })

    const content = response.content[0]
    if (content.type !== 'text') {
      throw new Error('Unexpected response type')
    }

    const jsonMatch = content.text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      throw new Error('No JSON found in response')
    }

    return JSON.parse(jsonMatch[0])
  } catch (error) {
    console.error('Origin analysis failed:', error)
    return {
      origin: 'UNKNOWN',
      confidence: 0,
      reasoning: 'Analysis failed',
    }
  }
}
