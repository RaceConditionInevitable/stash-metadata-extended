import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Timeline from './Timeline.svelte'
import type { TimelineLane } from './editing'

const lanes: TimelineLane[] = [
  {
    id: 'appearance:ada',
    label: 'SMX Ada / Default',
    record: { kind: 'appearance', id: 'ada-default' },
    editable: true,
    timing: 'ranges',
    intervals: [
      { start: 0.5, end: 1.5 },
      { start: 2.2, end: 3.4 },
    ],
  },
  {
    id: 'assignment:pair',
    label: 'Protects · Leader / Team',
    record: { kind: 'assignment', id: 'pair' },
    editable: true,
    timing: 'whole-file',
    intervals: [],
  },
  {
    id: 'song:solo',
    label: 'Night Signal · Radio Edit',
    record: { kind: 'song_usage', id: 'solo-1' },
    editable: false,
    timing: 'ranges',
    intervals: [{ start: 0.25, end: 2.75 }],
  },
  {
    id: 'song:unknown',
    label: 'Mystery cue',
    record: { kind: 'song_usage', id: 'local-unknown-1' },
    editable: true,
    timing: 'unknown',
    intervals: [],
  },
]

const noop = () => {}

const meta = {
  title: 'Shared/Timeline',
  component: Timeline,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    duration: { control: 'number' },
    position: { control: 'number' },
    lanes: { control: false },
    seek: { control: false },
    select: { control: false },
  },
  args: {
    duration: 6,
    position: 1.5,
    lanes,
    seek: noop,
    select: noop,
  },
} satisfies Meta<typeof Timeline>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const NoDuration: Story = {
  args: { duration: undefined, position: 0 },
}

export const UntimedOnly: Story = {
  args: {
    lanes: [
      {
        id: 'appearance:untimed',
        label: 'Unknown 1 / Default',
        record: { kind: 'appearance', id: 'unknown' },
        editable: true,
        timing: 'unknown',
        intervals: [],
      },
    ],
  },
}
