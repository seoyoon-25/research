import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import Link from 'next/link'
import {
  FolderKanban,
  LogOut,
  Home,
  BookOpen,
  FileText,
  Settings,
  ChevronRight,
} from 'lucide-react'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/login')

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* 사이드바 */}
      <aside className="w-56 bg-white border-r border-gray-200 flex flex-col fixed h-full z-10">
        {/* 로고 */}
        <div className="px-4 py-4 border-b border-gray-100">
          <Link href="/projects" className="flex items-center gap-2.5">
            <div className="w-7 h-7 bg-teal-600 rounded-lg flex items-center justify-center">
              <FolderKanban className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-gray-900 text-sm">ResearchMate</span>
          </Link>
        </div>

        {/* 내비게이션 */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <NavItem href="/projects" icon={Home} label="프로젝트" />
          <NavItem href="/library" icon={BookOpen} label="문헌 라이브러리" />
          <NavItem href="/memos" icon={FileText} label="메모" />
        </nav>

        {/* 사용자 정보 */}
        <div className="border-t border-gray-100 px-3 py-3">
          <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg">
            <div className="w-7 h-7 bg-teal-100 rounded-full flex items-center justify-center">
              <span className="text-xs font-semibold text-teal-700">
                {session.user?.name?.[0] || session.user?.email?.[0] || 'U'}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-gray-900 truncate">
                {session.user?.name || session.user?.email}
              </div>
            </div>
          </div>
          <Link
            href="/api/auth/signout"
            className="flex items-center gap-2 px-2 py-1.5 mt-1 text-xs text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            로그아웃
          </Link>
        </div>
      </aside>

      {/* 메인 콘텐츠 */}
      <div className="flex-1 ml-56">
        <main>{children}</main>
      </div>
    </div>
  )
}

function NavItem({
  href,
  icon: Icon,
  label,
}: {
  href: string
  icon: React.FC<{ className?: string }>
  label: string
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 px-2 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-lg transition-colors group"
    >
      <Icon className="w-4 h-4 text-gray-400 group-hover:text-gray-600 flex-shrink-0" />
      <span className="flex-1">{label}</span>
    </Link>
  )
}
