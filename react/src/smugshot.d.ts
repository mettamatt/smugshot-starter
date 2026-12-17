// Tells JSX about <smugshot-character>, as the package's README shows.
import type { DetailedHTMLProps, HTMLAttributes } from 'react'
import type { CharacterElement } from 'smugshot-character'

// Not "Attributes", which inside the module below would mean React's own type.
type CharacterAttributes = Partial<Pick<CharacterElement, 'seed' | 'character' | 'expression' | 'strength' | 'state' | 'size' | 'motion' | 'gaze' | 'doze' | 'linger'>>

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'smugshot-character': DetailedHTMLProps<HTMLAttributes<CharacterElement>, CharacterElement> & CharacterAttributes
    }
  }
}
