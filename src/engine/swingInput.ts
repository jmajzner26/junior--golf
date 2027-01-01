import type { Game } from './game.ts'

/** Bind once per active match. Only designated surfaces accept pointer presses.
 * Listen on down for timing. Browser-generated click events never advance a stage. */
export function bindSwingInput(game: Game, root: HTMLElement) {
  const win = root.ownerDocument.defaultView!
  let spaceHeld = false
  let pointer: number | undefined

  function keyDown(e: KeyboardEvent) {
    if (root.querySelector('dialog[open]')) return
    if (e.isComposing || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.code === 'Escape') {
      if (game.cancelSwing()) e.preventDefault()
      return
    }
    if (e.code !== 'Space') return
    if (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable=true]')) return
    e.preventDefault()
    if (spaceHeld || e.repeat) return
    spaceHeld = true
    if (game.store.getState().phase === 'moving') game.advance(90)
    else if (pointer === undefined) game.swingClick()
  }

  function keyUp(e: KeyboardEvent) {
    if (e.code !== 'Space') return
    if (spaceHeld) e.preventDefault()
    spaceHeld = false
  }

  function pointerDown(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0 || e.ctrlKey || e.metaKey || e.altKey ||
        e.defaultPrevented || pointer !== undefined || spaceHeld) return
    if (!(e.target instanceof Element) || !e.target.closest('[data-swing]')) return
    e.preventDefault()
    pointer = e.pointerId
    game.swingClick()
  }

  function release(e: PointerEvent) {
    if (pointer === e.pointerId) pointer = undefined
  }

  function blur() {
    spaceHeld = false
    pointer = undefined
    game.cancelSwing()
  }

  win.addEventListener('keydown', keyDown)
  win.addEventListener('keyup', keyUp)
  root.addEventListener('pointerdown', pointerDown)
  win.addEventListener('pointerup', release)
  win.addEventListener('pointercancel', release)
  win.addEventListener('blur', blur)
  return () => {
    win.removeEventListener('keydown', keyDown)
    win.removeEventListener('keyup', keyUp)
    root.removeEventListener('pointerdown', pointerDown)
    win.removeEventListener('pointerup', release)
    win.removeEventListener('pointercancel', release)
    win.removeEventListener('blur', blur)
    blur()
  }
}
