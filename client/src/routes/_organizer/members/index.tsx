import { createFileRoute, Link } from '@tanstack/react-router'
import { Check, Copy } from 'lucide-react'
import { useId, useState } from 'react'
import { getListMembersQueryOptions, useListMembers } from '@/api/generated/api'
import type { Member } from '@/api/generated/model'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { RadioGroup } from '@/components/ui/radio-group'
import { RadioGroupChip } from '@/components/ui/radio-group-chip'
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard'
import { useTranslate } from '@/l10n/translate'
import { dataOf } from '@/lib/dataOf'

export const Route = createFileRoute('/_organizer/members/')({
  loader: ({ context: { queryClient } }) => queryClient.query(getListMembersQueryOptions()),
  component: MemberListPage,
})

type Filter = 'all' | 'active' | 'inactive'

function matches(member: Member, search: string, filter: Filter): boolean {
  const needle = search.trim().toLocaleLowerCase()
  const text = `${member.firstName} ${member.lastName} ${member.mail}`.toLocaleLowerCase()
  const status = filter === 'all' || (filter === 'active') === member.active
  return status && text.includes(needle)
}

function MemberListPage() {
  const id = useId()
  const translate = useTranslate()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const members = useListMembers()
  const { copiedKey, failed, copy } = useCopyToClipboard()

  const list = dataOf(members.data)
  const shown = list?.filter((member) => matches(member, search, filter)) ?? []

  return (
    <>
      <PageTitle
        title={translate('members-title')}
        action={
          <Button asChild>
            <Link to="/members/new">{translate('members-add')}</Link>
          </Button>
        }
      />
      <div className="flex flex-col gap-3">
        <Field className="max-w-field">
          <FieldLabel htmlFor={`${id}-search`}>{translate('members-search')}</FieldLabel>
          <Input id={`${id}-search`} type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        </Field>
        <RadioGroup
          variant="chip"
          value={filter}
          onValueChange={(value) => setFilter(value as Filter)}
          aria-label={translate('members-filter')}
        >
          {(['all', 'active', 'inactive'] as const).map((option) => (
            <RadioGroupChip key={option} value={option}>
              {translate(`members-filter-${option}`)}
            </RadioGroupChip>
          ))}
        </RadioGroup>
        <p role="status" className="text-sm text-muted-foreground">
          {list ? translate('members-count', { count: shown.length }) : ''}
        </p>
        <p role="status" className="min-h-5 text-sm">
          {copiedKey !== undefined ? translate('members-mail-copied') : failed ? translate('members-copy-failed') : ''}
        </p>
      </div>
      {list && shown.length === 0 ? (
        <p>{translate('members-empty')}</p>
      ) : (
        <Section padded={false} className="overflow-hidden">
          <Table>
            <TableHeader className="bg-muted text-sm">
              <TableRow className="hover:bg-transparent">
                <TableHead className="px-4 text-muted-foreground">{translate('member-name')}</TableHead>
                <TableHead className="px-4 text-muted-foreground">{translate('member-mail')}</TableHead>
                <TableHead className="px-4 text-muted-foreground">{translate('member-status')}</TableHead>
                <TableHead className="px-4 text-muted-foreground">{translate('member-role')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((member) => (
                <TableRow key={member.id} className="even:bg-muted/50">
                  <TableCell className="px-4 py-2">
                    <Link
                      to="/members/$memberId"
                      params={{ memberId: String(member.id) }}
                    >
                      {member.lastName}, {member.firstName}
                    </Link>
                  </TableCell>
                  <TableCell className="px-4 py-2 whitespace-normal">
                    <span className="flex items-center gap-1">
                      <span className="min-w-0 break-words">{member.mail}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={copiedKey === member.id ? translate('members-mail-copied') : translate('members-copy-mail', { name: `${member.firstName} ${member.lastName}` })}
                        onClick={() => copy(member.id, member.mail)}
                      >
                        {copiedKey === member.id ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                      </Button>
                    </span>
                  </TableCell>
                  <TableCell className="px-4 py-2">{translate(member.active ? 'member-active' : 'member-inactive')}</TableCell>
                  <TableCell className="px-4 py-2">{member.organizer ? translate('member-organizer') : ''}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Section>
      )}
    </>
  )
}
