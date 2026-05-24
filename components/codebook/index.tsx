'use client'

import dynamic from 'next/dynamic'
import { Loader2 } from 'lucide-react'
import { ComponentProps } from 'react'

// SSR 방지를 위한 NetworkGraph dynamic import
export const NetworkGraph = dynamic(
  () => import('./NetworkGraph'),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
      </div>
    ),
  }
)

// Props 타입
export type NetworkGraphProps = ComponentProps<typeof NetworkGraph>
