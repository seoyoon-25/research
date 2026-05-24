/**
 * NextAuth 설정
 * Google OAuth + 이메일/비밀번호 인증 지원
 */

import { NextAuthOptions } from 'next-auth'
import { PrismaAdapter } from '@auth/prisma-adapter'
import GoogleProvider from 'next-auth/providers/google'
import CredentialsProvider from 'next-auth/providers/credentials'
import { compare } from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import {
  getGoogleClientId,
  getGoogleClientSecret,
  getNextAuthSecret,
  isDev,
} from '@/lib/env'

const loginSchema = z.object({
  email: z.string().email('유효한 이메일을 입력하세요'),
  password: z.string().min(8, '비밀번호는 8자 이상이어야 합니다'),
})

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    // Google OAuth
    GoogleProvider({
      clientId: getGoogleClientId(),
      clientSecret: getGoogleClientSecret(),
    }),

    // 이메일/비밀번호
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: '이메일', type: 'email' },
        password: { label: '비밀번호', type: 'password' },
      },
      async authorize(credentials) {
        // 입력 검증
        const parsed = loginSchema.safeParse(credentials)
        if (!parsed.success) {
          throw new Error('유효하지 않은 입력입니다')
        }

        const { email, password } = parsed.data

        // 사용자 조회
        const user = await prisma.user.findUnique({
          where: { email },
        })

        if (!user || !user.password) {
          throw new Error('이메일 또는 비밀번호가 일치하지 않습니다')
        }

        // 비밀번호 검증
        const isValid = await compare(password, user.password)
        if (!isValid) {
          throw new Error('이메일 또는 비밀번호가 일치하지 않습니다')
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        }
      },
    }),
  ],

  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30일
  },

  pages: {
    signIn: '/login',
    signOut: '/login',
    error: '/login',
  },

  callbacks: {
    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id
      }
      if (account) {
        token.provider = account.provider
      }
      return token
    },

    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string
      }
      return session
    },
  },

  secret: getNextAuthSecret(),

  debug: isDev(),
}

/**
 * 비밀번호 해싱 유틸리티 (회원가입 시 사용)
 */
export { hash } from 'bcryptjs'

/**
 * 비밀번호 해싱 함수 (bcrypt, cost factor 12)
 */
export async function hashPassword(password: string): Promise<string> {
  const { hash } = await import('bcryptjs')
  return hash(password, 12)
}
