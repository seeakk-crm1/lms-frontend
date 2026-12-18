import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'

const SMALL_SCREEN = 500
const POPUP_GAP = 12

// These match .robot-button in App.css.
function getRobotSize() {
  return window.innerWidth <= SMALL_SCREEN ? 90 : 120
}

// Leaves out the on-screen keyboard, so the popup stays above it.
function getVisibleHeight() {
  const viewport = window.visualViewport
  return viewport && viewport.scale === 1 ? viewport.height : window.innerHeight
}

function clamp(value: number, max: number) {
  return Math.max(0, Math.min(max, value))
}

export function useDraggableRobot(onClick: () => void) {
  const [position, setPosition] = useState(() => ({
    x: Math.max(0, window.innerWidth - getRobotSize() - 30),
    y: Math.max(0, window.innerHeight - getRobotSize() - 25),
  }))
  const dragRef = useRef({
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    initialX: 0,
    initialY: 0,
  })
  const suppressClickRef = useRef(false)

  // Keep robot inside screen when resizing.
  useEffect(() => {
    function handleResize() {
      setPosition((previous) => ({
        x: clamp(previous.x, window.innerWidth - getRobotSize()),
        y: clamp(previous.y, window.innerHeight - getRobotSize()),
      }))
    }

    window.addEventListener('resize', handleResize)
    window.visualViewport?.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      window.visualViewport?.removeEventListener('resize', handleResize)
    }
  }, [])

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    event.preventDefault()
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: event.clientX,
      startY: event.clientY,
      initialX: position.x,
      initialY: position.y,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current
    if (!drag.dragging) return

    const deltaX = event.clientX - drag.startX
    const deltaY = event.clientY - drag.startY

    if (Math.abs(deltaX) > 5 || Math.abs(deltaY) > 5) drag.moved = true
    if (!drag.moved) return

    setPosition({
      x: clamp(drag.initialX + deltaX, window.innerWidth - getRobotSize()),
      y: clamp(drag.initialY + deltaY, window.innerHeight - getRobotSize()),
    })
  }

  // Snap robot to nearest edge.
  function handlePointerUp() {
    const drag = dragRef.current
    if (!drag.dragging) return
    drag.dragging = false
    if (!drag.moved) return

    const maxX = window.innerWidth - getRobotSize()
    const maxY = window.innerHeight - getRobotSize()
    const { x, y } = position
    const [nearest] = [
      { distance: x, x: 0, y },
      { distance: maxX - x, x: maxX, y },
      { distance: y, x, y: 0 },
      { distance: maxY - y, x, y: maxY },
    ].sort((a, b) => a.distance - b.distance)

    setPosition({ x: nearest.x, y: nearest.y })

    // The browser sends a click after a drag; don't open the chat for it.
    suppressClickRef.current = true
    window.setTimeout(() => {
      suppressClickRef.current = false
    }, 150)
  }

  function handleClick() {
    if (!suppressClickRef.current) onClick()
  }

  // Place the popup beside the robot, always inside the screen.
  const visibleHeight = getVisibleHeight()
  const robotSize = getRobotSize()
  const width = Math.min(420, window.innerWidth - POPUP_GAP * 2)
  const height = Math.min(600, visibleHeight - POPUP_GAP * 2)
  let left = position.x + robotSize + POPUP_GAP

  if (left + width > window.innerWidth - POPUP_GAP) {
    left = position.x - width - POPUP_GAP
  }
  if (left < POPUP_GAP) {
    left = Math.max(POPUP_GAP, window.innerWidth - width - POPUP_GAP)
  }

  const top = Math.max(
    POPUP_GAP,
    Math.min(
      visibleHeight - height - POPUP_GAP,
      position.y + robotSize - height
    )
  )

  return {
    position,
    popup: { left, top, width, height },
    robotHandlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerUp,
      onClick: handleClick,
    },
  }
}
