import type { Meta, StoryObj } from '@storybook/svelte-vite'

import ProfileFields from './ProfileFields.svelte'

const meta = {
  title: 'Characters/ProfileFields',
  component: ProfileFields,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { value: { control: false } },
  args: {
    value: {
      name: 'SMX Ada',
      gender: 'FEMALE',
      alias_list: ['Leader alias', 'Ada'],
      details: 'Lead performer for synthetic scenes.',
      tag_ids: ['1'],
    },
  },
} satisfies Meta<typeof ProfileFields>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Empty: Story = {
  args: {
    value: { name: '', gender: null, alias_list: [], details: '', tag_ids: [] },
  },
}
