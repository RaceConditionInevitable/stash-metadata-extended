import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Browser from './Browser.svelte'
import { indexSnapshot } from '../../core/taxonomy'
import { all, categories } from './routes'
import { paths } from './catalog'
import { noop, sampleSnapshot } from '../../../.storybook/storyFixtures'

const data = sampleSnapshot()
const instance = data.registry.instanceId!
const index = indexSnapshot(data, paths)

const meta = {
  title: 'Taxonomy/Browser',
  component: Browser,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: { data: { control: false }, index: { control: false }, review: { control: false } },
  args: {
    data,
    index,
    route: all,
    instance,
    review: noop,
    shown: true,
  },
} satisfies Meta<typeof Browser>

export default meta
type Story = StoryObj<typeof meta>

export const AllTags: Story = {}

export const Categories: Story = {
  args: { route: categories },
}
