import Link from 'next/link'
import { FileAudio, Brain, Network, Users } from 'lucide-react'

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white dark:from-slate-950 dark:to-slate-900">
      {/* Header */}
      <header className="border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            ResearchMate
          </h1>
          <Link
            href="/login"
            className="px-4 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg text-sm font-medium hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors"
          >
            로그인
          </Link>
        </div>
      </header>

      {/* Hero */}
      <main className="max-w-6xl mx-auto px-4 py-20">
        <div className="text-center mb-16">
          <h2 className="text-4xl sm:text-5xl font-bold text-slate-900 dark:text-white mb-6">
            질적 연구를 위한
            <br />
            <span className="text-blue-600 dark:text-blue-400">AI 기반 분석 플랫폼</span>
          </h2>
          <p className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto mb-8">
            인터뷰 전사, 화자 분류, 코딩 작업을 AI가 도와드립니다.
            <br />
            연구에만 집중하세요.
          </p>
          <div className="flex gap-4 justify-center">
            <Link
              href="/login"
              className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
            >
              시작하기
            </Link>
            <Link
              href="/login"
              className="px-6 py-3 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              데모 보기
            </Link>
          </div>
        </div>

        {/* Features */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          <FeatureCard
            icon={<FileAudio className="w-8 h-8" />}
            title="자동 전사"
            description="Whisper AI로 인터뷰 오디오를 정확하게 텍스트로 변환합니다."
          />
          <FeatureCard
            icon={<Users className="w-8 h-8" />}
            title="화자 분류"
            description="Claude AI가 화자를 구분하고 출신 배경을 분류합니다."
          />
          <FeatureCard
            icon={<Brain className="w-8 h-8" />}
            title="코딩 지원"
            description="개방/축/선택 코딩을 체계적으로 관리하고 적용합니다."
          />
          <FeatureCard
            icon={<Network className="w-8 h-8" />}
            title="네트워크 시각화"
            description="코드 간 공출현 관계를 네트워크 그래프로 분석합니다."
          />
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 mt-20">
        <div className="max-w-6xl mx-auto px-4 py-8 text-center text-slate-500 dark:text-slate-400 text-sm">
          © 2026 ResearchMate. 질적 연구자를 위한 AI 분석 도구.
        </div>
      </footer>
    </div>
  )
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode
  title: string
  description: string
}) {
  return (
    <div className="p-6 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 hover:shadow-lg transition-shadow">
      <div className="text-blue-600 dark:text-blue-400 mb-4">{icon}</div>
      <h3 className="font-semibold text-slate-900 dark:text-white mb-2">{title}</h3>
      <p className="text-sm text-slate-600 dark:text-slate-400">{description}</p>
    </div>
  )
}
