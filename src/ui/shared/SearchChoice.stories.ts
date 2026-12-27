import type { Meta, StoryObj } from '@storybook/svelte-vite'

import SearchChoice from './SearchChoice.svelte'

const noop = () => {}

const options = [
  { id: 'work-a', name: 'Night Signal' },
  { id: 'work-b', name: 'Second Work' },
  { id: 'work-c', name: 'Archived Work' },
]

async function openMenu({ canvasElement }: { canvasElement: HTMLElement }) {
  const input = canvasElement.querySelector<HTMLInputElement>('input')
  input?.focus()
  input?.click()
  await new Promise(resolve => setTimeout(resolve, 20))
}

const meta = {
  title: 'Shared/SearchChoice',
  component: SearchChoice,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  argTypes: {
    label: { control: 'text' },
    options: { control: 'object' },
    selected: { control: 'text' },
    choose: { control: false },
    load: { control: false },
    disabled: { control: 'boolean' },
  },
  args: {
    label: 'Song',
    options,
    selected: 'Night Signal',
    choose: noop,
  },
} satisfies Meta<typeof SearchChoice>

export default meta
type Story = StoryObj<typeof meta>

export const StaticOptions: Story = {
  play: openMenu,
}

export const EmptyOptions: Story = {
  args: { label: 'Tags', options: [], selected: '', choose: noop },
  play: openMenu,
}

export const Disabled: Story = {
  args: { label: 'Song', options, selected: 'Night Signal', disabled: true },
}

export const RemoteLoading: Story = {
  args: {
    label: 'Tag',
    options: [],
    selected: '',
    choose: noop,
    load: async (_query: string, page: number) => {
      await new Promise(resolve => setTimeout(resolve, 20))
      return {
        rows: [
          { id: `remote-${page}-1`, name: `Remote result ${page}.1` },
          { id: `remote-${page}-2`, name: `Remote result ${page}.2` },
        ],
        count: 24,
      }
    },
  },
  play: async ({ canvasElement }) => {
    await openMenu({ canvasElement })
    await new Promise(resolve => setTimeout(resolve, 260))
  },
}
