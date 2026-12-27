import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { createRawSnippet } from 'svelte'

import RuleDetail from './RuleDetail.svelte'
import { sampleRuleConfig, sampleRuleLibrary } from '../../../.storybook/storyFixtures'

const config = sampleRuleConfig()
const diagnostics = createRawSnippet(() => ({
  render: () => `<div style="display:grid;gap:8px;padding:8px"><strong>Evaluator preview</strong><p style="margin:0;color:var(--sub)">Run the draft rule against a scene to inspect diagnostics.</p></div>`,
}))

const meta = {
  title: 'Rules/RuleDetail',
  component: RuleDetail,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: {
    config: { control: false },
    library: { control: false },
    diagnostics: { control: false },
  },
  args: {
    rule: config.rules[0],
    config,
    library: sampleRuleLibrary(),
    unsaved: false,
    diagnostics,
  },
} satisfies Meta<typeof RuleDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
