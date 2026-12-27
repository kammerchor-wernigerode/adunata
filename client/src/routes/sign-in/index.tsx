import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useFragmentSecret } from '@/access/useFragmentSecret'
import { ConfirmSignIn } from './-components/ConfirmSignIn'
import { RequestSignIn } from './-components/RequestSignIn'

export const Route = createFileRoute('/sign-in/')({ staticData: { width: 'reading' }, component: SignInPage })

function SignInPage() {
  const [secret, setSecret] = useFragmentSecret()
  const [requestedNew, setRequestedNew] = useState(false)

  function requestNew() {
    setRequestedNew(true)
    setSecret('')
  }

  return secret ? <ConfirmSignIn key={secret} secret={secret} onRequestNew={requestNew} /> : <RequestSignIn focusTitle={requestedNew} />
}
