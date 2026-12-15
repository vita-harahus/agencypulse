import * as T from '@radix-ui/react-tabs'
import { cn } from '@/lib/utils'

export const Tabs = T.Root
export const TabsContent = T.Content

export function TabsList({ className, ...p }: T.TabsListProps) {
  return (
    <T.List
      className={cn('inline-flex max-w-full flex-wrap gap-1 rounded-full bg-line-2 p-1 ring-1 ring-line', className)}
      {...p}
    />
  )
}

export function TabsTrigger({ className, ...p }: T.TabsTriggerProps) {
  return (
    <T.Trigger
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium text-muted transition-colors data-[state=active]:bg-night data-[state=active]:text-on-night data-[state=active]:shadow-card [&_svg]:size-4',
        className,
      )}
      {...p}
    />
  )
}
