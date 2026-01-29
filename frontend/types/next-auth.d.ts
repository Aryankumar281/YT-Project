import NextAuth, { DefaultSession } from "next-auth"

declare module "next-auth" {
  interface Session {
    backendToken?: string
    accessToken?: string
    user: {
      id: string
    } & DefaultSession["user"]
  }
}