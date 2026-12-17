export const targets = {
  scene:310, character:250, unknown:250, tag:170, category:260, song:180
} as const
export type Kind = keyof typeof targets
