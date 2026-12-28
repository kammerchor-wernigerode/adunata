import { z } from 'zod'
import { ChangeMemberBody } from '@/api/generated/api.zod'
import type { MemberChange } from '@/api/generated/model'
import { holdsCharacterRefusedInMailAddress } from '@/lib/invisibleCharacter'

export type MemberValues = MemberChange & { organizer: boolean }

const textAroundAtSign = /.@./

export const memberSchema = ChangeMemberBody.extend({ organizer: z.boolean() })
  .refine(({ mail }) => textAroundAtSign.test(mail) && !holdsCharacterRefusedInMailAddress(mail), { path: ['mail'], error: 'invalid' })
  .refine(({ organizer, active }) => active || !organizer, { path: ['organizer'], error: 'invalid' })
