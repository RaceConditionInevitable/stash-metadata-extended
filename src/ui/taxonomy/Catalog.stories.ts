import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Catalog from './Catalog.svelte'
import { indexSnapshot } from '../../core/taxonomy'
import { paths } from './catalog'
import { noop, sampleSnapshot } from '../../../.storybook/storyFixtures'

const data = sampleSnapshot()
const instance = data.registry.instanceId!

const meta = {
  title: 'Taxonomy/Catalog',
  component: Catalog,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: { data: { control: false }, index: { control: false }, review: { control: false } },
  args: {
    data,
    index: indexSnapshot(data, paths),
    instance,
    review: noop,
  },
} satisfies Meta<typeof Catalog>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
