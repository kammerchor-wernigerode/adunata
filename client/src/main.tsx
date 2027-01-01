import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { setNonce } from 'get-nonce'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { config } from 'zod/v4/core'
import { TooltipProvider } from './components/ui/tooltip'
import { LocalizationProvider } from './l10n/LocalizationProvider'
import { createQueryClient } from './lib/queryClient'
import { countStartSignFromItsFirstFrame } from './lib/startSign'
import { createAppRouter } from './router'

const cspNonce = document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')?.nonce
if (cspNonce) setNonce(cspNonce)
config({ jitless: true })
countStartSignFromItsFirstFrame()

const queryClient = createQueryClient()
const router = createAppRouter(queryClient)

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no element with the id root')

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <LocalizationProvider>
        <TooltipProvider>
          <RouterProvider router={router} />
        </TooltipProvider>
      </LocalizationProvider>
    </QueryClientProvider>
  </StrictMode>,
)
