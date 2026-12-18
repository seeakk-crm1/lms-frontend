import { Component, lazy, Suspense } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useMandatoryFollowUpBlocked } from '../../hooks/useMandatoryFollowUpBlocked'
import { useOverdueMandatoryBlocked } from '../../hooks/useOverdueMandatoryFollowUps'
import useAuthStore from '../../store/useAuthStore'
import type { User } from '../../types/user.types'
import { hasPermission } from '../../utils/permissions'
import { assistantMode, defaultConfig } from './assistant.config'

const AssistantPopup = lazy(() => import('./AssistantPopup'))

// Superadmins always have it; they can give it to other roles.
const ASSISTANT_PERMISSION = 'ASSISTANT_USE'
const MANAGE_PERMISSION = 'ASSISTANT_MANAGE'

/** A fault in the assistant must never take the CRM page down with it. */
class AssistantBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error('[Assistant] Stopped after an error', error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

function AssistantForUser({ user }: { user: User }) {
  const overdue = useOverdueMandatoryBlocked()
  const mandatory = useMandatoryFollowUpBlocked()

  // Not shown until both checks have answered. This is only for display: the
  // backend makes its own check on every request.
  const checked =
    overdue.query.data !== undefined && mandatory.query.data !== undefined
  if (!checked || overdue.blocked || mandatory.blocked) return null

  const config = {
    ...defaultConfig,
    userName: user.name?.trim().split(/\s+/)[0] || 'there',
  }

  return createPortal(
    <Suspense fallback={null}>
      <AssistantPopup
        config={config}
        canManage={hasPermission(user, MANAGE_PERMISSION)}
      />
    </Suspense>,
    document.body
  )
}

/** The AI assistant, for signed-in users who are allowed to use it. */
export default function AssistantWidget() {
  const user = useAuthStore((state) => state.user)

  if (assistantMode === 'off' || !user) return null
  if (!hasPermission(user, ASSISTANT_PERMISSION)) return null

  return (
    <AssistantBoundary>
      {/* A different user starts with an empty assistant */}
      <AssistantForUser key={user.id} user={user} />
    </AssistantBoundary>
  )
}
