import type { CSSProperties } from 'react'

/**
 * A Figma icon (SVG file) drawn in the current text colour, so the same icon
 * works on light and selected (sage) backgrounds.
 */
export function Icon({ src, size = 16, className, style }: { src: string; size?: number; className?: string; style?: CSSProperties }) {
  return (
    <span aria-hidden className={'ic' + (className ? ' ' + className : '')}
      style={{ width: size, height: size, WebkitMaskImage: `url("${src}")`, maskImage: `url("${src}")`, ...style }} />
  )
}
