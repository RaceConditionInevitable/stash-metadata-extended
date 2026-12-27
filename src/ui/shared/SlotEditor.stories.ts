import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { createRawSnippet } from 'svelte'

import SlotEditor from './SlotEditor.svelte'
import { cover } from './covers'
import { signature, type EntityRef } from '../../core/model'

const ref = (type: EntityRef['type'], id: string): EntityRef => ({ type, id })

const pairSignature = signature.parse({
  id: 'pair',
  allowSameEntityAcrossSlots: true,
  slots: [
    { id: 'leader', label: 'Leader', allowedTypes: ['character'], min: 1, max: 1 },
    { id: 'team', label: 'Team', allowedTypes: ['character'], min: 1, max: 2, ordered: true },
  ],
})

const teamSignature = signature.parse({
  id: 'team',
  slots: [
    { id: 'captain', label: 'Captain', allowedTypes: ['character'], min: 1, max: 1 },
    { id: 'members', label: 'Members', allowedTypes: ['character'], min: 2, max: null, ordered: true },
  ],
})

const candidates = [
  {
    ref: ref('character', 'ada'),
    label: 'SMX Ada',
    image: cover('character', 'performer/ada'),
    fallback: { kind: 'character' as const, id: 'performer/ada' },
  },
  {
    ref: ref('character', 'bo'),
    label: 'SMX Bo',
    image: cover('character', 'performer/bo'),
    fallback: { kind: 'character' as const, id: 'performer/bo' },
  },
  {
    ref: ref('character', 'cy'),
    label: 'SMX Cy',
    image: cover('character', 'performer/cy'),
    fallback: { kind: 'character' as const, id: 'performer/cy' },
  },
  {
    ref: ref('appearance', 'ada-default'),
    label: 'SMX Ada / Default',
    image: cover('character', 'character/ada-default'),
    fallback: { kind: 'character' as const, id: 'character/ada-default' },
  },
]

const preview = createRawSnippet(() => ({
  render: () => `<p style="margin:8px 0 0;color:var(--sub);font-size:12px">SMX Ada leads SMX Bo.</p>`,
}))

const noop = () => {}

const meta = {
  title: 'Shared/SlotEditor',
  component: SlotEditor,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    signature: { control: false },
    slots: { control: false },
    candidates: { control: false },
    issues: { control: false },
    preview: { control: false },
    inspect: { control: false },
    change: { control: false },
    compact: { control: 'boolean' },
    readonly: { control: 'boolean' },
  },
  args: {
    signature: pairSignature,
    slots: { leader: [ref('character', 'ada')], team: [ref('character', 'bo')] },
    candidates,
    issues: [],
    change: noop,
    inspect: noop,
    preview,
    compact: false,
    readonly: false,
  },
} satisfies Meta<typeof SlotEditor>

export default meta
type Story = StoryObj<typeof meta>

export const PairEditor: Story = {}

export const CompactReadonly: Story = {
  args: { compact: true, readonly: true },
}

export const CompactEditable: Story = {
  args: { compact: true, preview },
}

export const EmptyTeam: Story = {
  args: {
    slots: { leader: [ref('character', 'ada')], team: [] },
  },
}

export const ValidationIssues: Story = {
  args: {
    signature: teamSignature,
    slots: { captain: [ref('character', 'ada')], members: [ref('character', 'bo')] },
    issues: [{ slotId: 'members', message: 'Add at least two members.' }],
    preview: undefined,
  },
}

export const OrderedTeam: Story = {
  args: {
    signature: teamSignature,
    slots: {
      captain: [ref('character', 'ada')],
      members: [ref('character', 'bo'), ref('character', 'cy')],
    },
    preview: undefined,
  },
}
