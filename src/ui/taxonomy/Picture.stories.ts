import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, waitFor, within } from 'storybook/test'

import Picture from './Picture.svelte'
import { cover } from '../shared/covers'
import { STORY_PNG_KEY } from '../../../.storybook/mockData'

const meta = {
  title: 'Taxonomy/Picture',
  component: Picture,
  tags: ['autodocs'],
  parameters: { layout: 'centered', smxMock: { scenario: 'default' } },
  argTypes: { fallback: { control: 'object' } },
  args: {
    src: '',
    alt: 'Glasses placeholder',
    fallback: { kind: 'tag', id: 'tag/glasses' },
  },
} satisfies Meta<typeof Picture>

export default meta
type Story = StoryObj<typeof meta>

export const Fallback: Story = {}

export const PlaceholderImage: Story = {
  args: { src: cover('tag', 'tag/glasses') },
}

export const CharacterFallback: Story = {
  args: { fallback: { kind: 'character', id: 'performer/ada' } },
}

export const SceneFallback: Story = {
  args: { fallback: { kind: 'scene', id: 'scene/night-signal' } },
}

export const AssetArtwork: Story = {
  args: { src: STORY_PNG_KEY },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByAltText('Glasses placeholder')).toBeTruthy()
  },
}

export const MissingAsset: Story = {
  args: { src: 'png:0000000000000000000000000000000000000000000000000000000000000000', fallback: undefined },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('Image unavailable')).toBeTruthy()
  },
}

export const FailedImage: Story = {
  args: { src: '/__missing__/picture.png' },
  play: async ({ canvasElement }) => {
    await waitFor(() => {
      if (!canvasElement.querySelector('[data-cover="tag"]')) throw new Error('Fallback cover not rendered yet')
    })
  },
}
