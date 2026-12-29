import { useEffect, useId, useRef } from 'react'
import type { JoinCheck, JoinedProject } from '@/api/generated/model'
import { ActionButton } from '@/components/ActionButton'
import { NarrowColumn } from '@/components/NarrowColumn'
import { Section } from '@/components/Section'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import type { ActionState } from '@/hooks/actionStore'
import { type Message, useTranslate } from '@/l10n/translate'

type Props = {
  title: string
  check: JoinCheck
  /** The ids of the projects in the order of the field "Projects". */
  order: number[]
  error?: Message
  action: ActionState | undefined
  saveId: string
  onSave: () => void
  onBack: () => void
}

const cut = '\u0000'

function strongStart(text: string) {
  const [before, after] = text.split(cut)
  return (
    <p className="wrap-anywhere">
      <strong className="font-semibold">{before}</strong>
      {after}
    </p>
  )
}

/** The step "Check the change", which names what joining its projects does to the invited members of a gathering before it is saved. Focuses its heading when it opens. */
export function JoinCheckStep({ title, check, order, error, action, saveId, onSave, onBack }: Props) {
  const translate = useTranslate()
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const projects = check.projects.toSorted((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
  const names = check.leaving.map((member) => `${member.firstName} ${member.lastName}`).join(', ')
  const namesParagraph = names && <p className="wrap-anywhere">{names}</p>

  useEffect(() => heading.current?.focus(), [])

  function asked(project: JoinedProject) {
    const { asked: count, declined, neverAnswered, name } = project
    const split =
      neverAnswered === 0
        ? translate('join-check-all-declined', { count })
        : declined === 0
          ? translate('join-check-none-answered', { count })
          : translate('join-check-split', { declined, neverAnswered })
    const [before, after] = translate('join-check-asked', { count, cut, title, name }).split(cut)
    return (
      <p className="wrap-anywhere">
        <strong className="font-semibold">{before}</strong>
        {`${after} ${split}${project.oldLink ? ` ${translate('join-check-link', { count, title })}` : ''}`}
      </p>
    )
  }

  function block(project: JoinedProject) {
    const { name } = project
    return (
      <>
        <p className="wrap-anywhere">{translate('join-check-opening', { count: check.invitedCount, title, name })}</p>
        {project.entering > 0 && strongStart(translate('join-check-entering', { count: project.entering, cut, name }))}
        {project.asked > 0 && asked(project)}
        {project.asked > 0 && projects.length === 1 && namesParagraph}
        {project.fromLineUp > 0 && strongStart(translate('join-check-from-line-up', { count: project.fromLineUp, cut, title, name }))}
      </>
    )
  }

  return (
    <>
      <h1 id={headingId} ref={heading} tabIndex={-1} className="break-words">
        {translate('join-check-title')}
      </h1>
      <NarrowColumn>
        <Section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-3">
          {projects.map((project) =>
            projects.length === 1 ? (
              <div key={project.id} className="contents">
                {block(project)}
              </div>
            ) : (
              <div key={project.id} className="flex min-w-0 flex-col gap-3">
                <h3 className="wrap-anywhere">{project.name}</h3>
                {block(project)}
              </div>
            ),
          )}
          {projects.length > 1 && namesParagraph}
          <p className="mt-2">{translate('join-check-closing', { count: check.leaving.length })}</p>
          <div role="alert" className="empty:hidden">
            {error && <Alert variant="error">{translate(error.id, error.args)}</Alert>}
          </div>
          <div className="flex flex-wrap gap-3">
            <ActionButton id={saveId} action={action} runningText="running-save" onClick={onSave}>
              {translate('join-check-save')}
            </ActionButton>
            <Button variant="outline" className="h-auto min-h-11 max-w-full py-2 whitespace-normal" disabled={action?.running} onClick={onBack}>
              {translate('join-check-back')}
            </Button>
          </div>
        </Section>
      </NarrowColumn>
    </>
  )
}
