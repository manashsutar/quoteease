import { PageFade } from '@/components/motion'

// A template (unlike a layout) is re-created on every navigation, so each page fades in.
export default function Template({ children }: { children: React.ReactNode }) {
  return <PageFade>{children}</PageFade>
}
