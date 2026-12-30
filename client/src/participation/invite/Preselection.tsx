import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { ActionStatus } from '@/components/ActionStatus'
import { RunningTextSwap } from '@/components/RunningTextSwap'
import { Button } from '@/components/ui/button'
import { defaultFilter } from 'cmdk'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { ListedProject } from '@/api/generated/model'
import { Spinner } from '@/components/ui/spinner'
import type { ActionState } from '@/hooks/actionStore'
import { useActionSign } from '@/hooks/useActionSign'
import { useLocale, useTranslate } from '@/l10n/translate'
import { useInstanceTimeZone } from '@/hooks/useInstanceTimeZone'
import { hasTimes } from '@/lib/dayOrTime'
import { cn } from '@/lib/utils'
import { type GatheringOption, shortSpan } from './choice'

type PreselectionProps = {
  projects: ListedProject[]
  options: GatheringOption[]
  activeCount: number
  action: ActionState | undefined
  disabled?: boolean
  onProject: (id: number) => void
  onGathering: (id: number) => void
  onAll: () => void
}

export const preselectionId = 'invite-preselection'

const optionClassName =
  'min-h-11 whitespace-normal wrap-anywhere forced-colors:outline-none forced-colors:data-[selected=true]:outline-2 forced-colors:data-[selected=true]:outline-solid forced-colors:data-[selected=true]:outline-[Highlight]'

function filterByText(value: string, search: string, keywords?: string[]) {
  return keywords?.length ? defaultFilter(keywords.join(' '), search) : defaultFilter(value, search)
}

/** The combobox "Apply a preselection", which applies the line-up of a project, the invitees of a gathering or all active members at once and closes. */
export function Preselection({ projects, options, activeCount, action, disabled, onProject, onGathering, onAll }: PreselectionProps) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const { timeZone, pending } = useInstanceTimeZone(options.some(({ gathering }) => hasTimes(gathering)))
  const sign = useActionSign(preselectionId, action)
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')

  function choose(apply: () => void) {
    setOpen(false)
    setTerm('')
    apply()
  }

  return (
    <div className="flex flex-col gap-2">
      <span id="invite-preselection-label" className="font-semibold">
        {translate('invite-preselection')}
      </span>
      <Popover open={open} onOpenChange={(next) => setOpen(next && !sign.pressed)}>
        <PopoverTrigger asChild>
          <Button
            id={preselectionId}
            variant="outline"
            disabled={disabled}
            aria-disabled={sign.pressed || undefined}
            aria-labelledby={sign.saysText ? undefined : 'invite-preselection-label invite-preselection-value'}
            className="h-auto min-h-11 w-full justify-between py-2 text-left whitespace-normal"
          >
            <RunningTextSwap id="invite-preselection-value" saysText={sign.saysText} runningText="running-load">
              {translate('invite-preselection-choose')}
            </RunningTextSwap>
            {sign.spins ? <Spinner /> : <ChevronDown aria-hidden="true" className={cn(sign.saysText && 'opacity-0')} />}
          </Button>
        </PopoverTrigger>
        <ActionStatus sign={sign} runningText="running-load" />
        <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-0 p-0">
          <Command label={translate('invite-preselection-search')} filter={filterByText}>
            <CommandInput
              value={term}
              onValueChange={setTerm}
              placeholder={translate('invite-preselection-placeholder')}
            />
            <CommandList label={translate('invite-preselection')}>
              <CommandEmpty>{translate('invite-preselection-empty', { term })}</CommandEmpty>
              {projects.length > 0 && (
                <CommandGroup heading={translate('invite-preselection-projects')}>
                  {projects.map((project) => {
                    const label = translate('invite-preselection-project', { name: project.name, count: project.activeLineUpCount })
                    return (
                      <CommandItem key={project.id} value={`project-${project.id}`} keywords={[label]} className={optionClassName} onSelect={() => choose(() => onProject(project.id))}>
                        {label}
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              )}
              {projects.length > 0 && <CommandSeparator />}
              {options.length > 0 && !pending && (
                <CommandGroup heading={translate('invite-preselection-gatherings')}>
                  {options.map(({ gathering, count }) => {
                    const label = translate('invite-preselection-gathering', { title: gathering.title, span: shortSpan(gathering, timeZone, locale, translate), count })
                    return (
                      <CommandItem key={gathering.id} value={String(gathering.id)} keywords={[label]} className={optionClassName} onSelect={() => choose(() => onGathering(gathering.id))}>
                        {label}
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              )}
              {options.length > 0 && <CommandSeparator />}
              <CommandGroup>
                <CommandItem className={optionClassName} onSelect={() => choose(onAll)}>
                  {translate('invite-preselection-all', { count: activeCount })}
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  )
}
