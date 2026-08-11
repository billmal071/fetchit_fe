// src/lib/utils.ts
export function cn(...classes: (string | boolean | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}
export const inDevEnvironment =
  !!process && process.env.NODE_ENV === 'development'
const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export function isSameArray<T>(arr1: T[], arr2: T[]): boolean {
  if (arr1.length !== arr2.length) return false

  return arr1.every((value, index) => value === arr2[index])
}

export const mouseTextEffect = (
  event: React.MouseEvent<HTMLElement> | MouseEvent,
  { speed = 5 }: { speed?: number } = {}
) => {
  const target = (event.target as HTMLElement).closest(
    '[data-value]'
  ) as HTMLElement
  if (!target || !target.dataset.value) return

  const originalValue = target.dataset.value
  const length = originalValue.length

  // Lock the box to prevent layout shifts (shaking) while the glyphs churn.
  // We use getBoundingClientRect for sub-pixel precision.
  const rect = target.getBoundingClientRect()
  const computed = getComputedStyle(target)
  const lineHeight =
    parseFloat(computed.lineHeight) || parseFloat(computed.fontSize) * 1.2 || rect.height

  // Scrambled glyphs don't keep the widths of the ones they replace — a 'W' is
  // far wider than an 'i' — so text left free to wrap re-flows every frame and
  // visibly stutters. `nowrap` freezes the run on one line and makes the
  // animation smooth.
  //
  // It's only safe while the text already fits one line, though: on a heading
  // that wraps, nowrap yanks both lines together for the duration and snaps
  // back on cleanup. In that case pin the height instead and let it wrap.
  const isSingleLine = rect.height < lineHeight * 1.5

  target.style.width = `${rect.width}px`
  target.style.overflow = 'hidden'
  if (isSingleLine) {
    target.style.whiteSpace = 'nowrap'
  } else {
    target.style.height = `${rect.height}px`
  }

  // Cancel any existing animation on this specific element
  const existingId = (target as HTMLElement & { _mouseTextAnimId?: number | null })._mouseTextAnimId
  if (existingId) cancelAnimationFrame(existingId)

  let iteration = 0
  let lastTimestamp = 0

  const animate = (timestamp: number) => {
    if (!lastTimestamp) lastTimestamp = timestamp
    const deltaTime = timestamp - lastTimestamp

    if (deltaTime >= speed) {
      target.textContent = originalValue
        .split('')
        .map((char, index) => {
          if (index < iteration) {
            return originalValue[index]
          }

          // Only scramble alphanumeric characters to preserve symbols & spaces
          if (!/[a-zA-Z0-9]/.test(char)) return char

          const isUpper = char === char.toUpperCase()
          const charPool = isUpper ? letters : letters.toLowerCase()
          return charPool[Math.floor(Math.random() * charPool.length)]
        })
        .join('')
        .slice(0, length) // Absolute guarantee of length consistency

      if (iteration >= length) {
        // Clean up: release the locked box
        target.style.width = ''
        target.style.height = ''
        target.style.overflow = ''
        target.style.whiteSpace = ''
        ;(target as HTMLElement & { _mouseTextAnimId?: number | null })._mouseTextAnimId = null
        return
      }

      iteration += 1 / 3
      lastTimestamp = timestamp
    }

    ;(target as HTMLElement & { _mouseTextAnimId?: number | null })._mouseTextAnimId = requestAnimationFrame(animate)
  }

  ;(target as HTMLElement & { _mouseTextAnimId?: number | null })._mouseTextAnimId = requestAnimationFrame(animate)
}