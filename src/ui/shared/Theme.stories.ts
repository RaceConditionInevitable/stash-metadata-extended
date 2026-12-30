import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { createRawSnippet } from 'svelte'
import { expect, userEvent, within } from 'storybook/test'

import Theme from './Theme.svelte'

const sample = createRawSnippet(() => ({
  render: () => `<div class="smx-page" style="max-width:980px">
    <header class="smx-page-head">
      <div>
        <h1 class="smx-page-title" tabindex="-1">Shared foundations</h1>
        <p class="smx-meta">Graphite tokens, controls, fields and interaction states.</p>
      </div>
      <div class="smx-actions">
        <span class="smx-meta" role="status">Saved and verified.</span>
        <button type="button">Secondary action</button>
        <button type="button" data-primary>Primary action</button>
        <button type="button" class="smx-button--danger">Delete record</button>
      </div>
    </header>
    <section class="smx-section">
      <h2 class="smx-section-title">Typography and actions</h2>
      <h3 class="smx-subheading">Subgroup heading</h3>
      <p class="smx-meta">Secondary metadata · <span class="smx-numeric">12 / 24</span></p>
      <div class="smx-actions">
        <button type="button" class="smx-button--compact">Compact action</button>
        <button type="button" class="smx-icon-button" aria-label="More actions">⋯</button>
        <button type="button" aria-pressed="true">Pressed toggle</button>
        <a class="smx-action-link" href="#foundations">Action link</a>
        <a class="smx-button-link" href="#settings">Button link</a>
      </div>
      <nav aria-label="Demo navigation" style="max-width:240px">
        <a class="smx-nav-item" href="#current" aria-current="page">Current route</a>
      </nav>
    </section>
    <section class="smx-section smx-section-divided">
      <h2 class="smx-section-title">Fields and native controls</h2>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px">
        <div class="smx-field">
          <label class="smx-label" for="theme-scene-title">Scene title</label>
          <input id="theme-scene-title" value="Night Signal" aria-describedby="theme-scene-title-hint"/>
          <small class="smx-hint" id="theme-scene-title-hint">Shown in the scene grid, queue and detail view.</small>
        </div>
        <div class="smx-field">
          <label class="smx-label" for="theme-rating">Rating</label>
          <input id="theme-rating" value="120" aria-invalid="true" aria-describedby="theme-rating-error"/>
          <small class="smx-field-error" id="theme-rating-error" role="alert">Enter a whole number from 1 to 100.</small>
        </div>
        <div class="smx-field">
          <label class="smx-label" for="theme-code">Scene code</label>
          <input id="theme-code" value="NS-001" disabled aria-describedby="theme-code-reason"/>
          <small class="smx-hint" id="theme-code-reason">Read-only identifier from the source library.</small>
        </div>
        <div class="smx-field">
          <label class="smx-label" for="theme-select">Native select</label>
          <select id="theme-select"><option>Graphite</option><option>Light</option></select>
        </div>
      </div>
      <div class="smx-actions">
        <label class="smx-check"><input type="checkbox" checked/> Native checkbox</label>
        <label class="smx-check"><input type="radio" name="theme-radio" checked/> Native radio</label>
        <label class="smx-check"><input type="checkbox" disabled/> Disabled option</label>
      </div>
      <label class="smx-field" for="theme-notes">
        <span class="smx-label">Notes</span>
        <textarea id="theme-notes" rows="2">Describe the scene.</textarea>
      </label>
    </section>
    <section class="smx-section smx-section-divided">
      <h2 class="smx-section-title">States and feedback</h2>
      <div class="smx-actions">
        <button type="button" id="theme-focus-target">Focus target</button>
        <button type="button" id="theme-hover-target">Hover target</button>
        <span class="smx-current-step" aria-current="step" style="padding:4px 8px;border:1px solid var(--line)">Current step</span>
        <span class="smx-panel">Panel surface</span>
      </div>
      <div class="smx-popup" role="listbox" aria-label="Option example" style="max-width:280px">
        <div class="smx-option" data-highlighted role="option" aria-selected="false">Highlighted option</div>
        <div class="smx-option" data-selected role="option" aria-selected="true">
          <span>Selected option</span><span class="smx-option-check" aria-hidden="true">✓</span>
        </div>
        <div class="smx-option" data-disabled role="option" aria-disabled="true" aria-selected="false">Disabled option</div>
      </div>
      <details class="smx-disclosure" id="theme-open-disclosure" open>
        <summary>Open disclosure</summary>
        <p class="smx-meta">Expanded supporting content.</p>
      </details>
      <div class="smx-notice" data-kind="error" id="theme-region-error">
        <span class="smx-notice-marker" aria-hidden="true">!</span>
        <span class="smx-notice-message" role="alert">Preferences could not be saved. Review the draft and retry.</span>
        <button type="button" class="smx-button--compact">Retry</button>
      </div>
      <div class="smx-actions">
        <div class="smx-media-well smx-media-well--scene" style="width:180px">Media well</div>
      </div>
    </section>
  </div>`,
}))

async function verifyFoundations({ canvasElement }: { canvasElement: HTMLElement }) {
  const canvas = within(canvasElement)
  expect(canvas.getByRole('heading', { name: 'Shared foundations', level: 1 })).toBeTruthy()
  expect(canvas.getByRole('heading', { name: 'Typography and actions', level: 2 })).toBeTruthy()
  expect(canvas.getByRole('heading', { name: 'Subgroup heading', level: 3 })).toBeTruthy()
  expect(canvas.getByRole('button', { name: 'Primary action' })).toBeTruthy()
  expect(canvas.getByRole('button', { name: 'Delete record' })).toBeTruthy()
  expect(canvas.getByRole('button', { name: 'Compact action' })).toBeTruthy()
  expect(canvas.getByRole('button', { name: 'More actions' })).toBeTruthy()
  expect(canvas.getByRole('button', { name: 'Pressed toggle' }).getAttribute('aria-pressed')).toBe('true')
  expect(canvas.getByRole('link', { name: 'Action link' }).getAttribute('href')).toBe('#foundations')
  expect(canvas.getByRole('link', { name: 'Button link' }).getAttribute('href')).toBe('#settings')
  expect(canvas.getByRole('link', { name: 'Current route' }).getAttribute('aria-current')).toBe('page')

  const title = canvas.getByLabelText('Scene title')
  expect(title.getAttribute('aria-describedby')).toBe(canvas.getByText('Shown in the scene grid, queue and detail view.').id)
  const rating = canvas.getByLabelText('Rating')
  expect(rating.getAttribute('aria-invalid')).toBe('true')
  expect(rating.getAttribute('aria-describedby')).toBe(canvas.getByText('Enter a whole number from 1 to 100.').id)
  const code = canvas.getByLabelText('Scene code')
  expect((code as HTMLInputElement).disabled).toBe(true)
  expect(code.getAttribute('aria-describedby')).toBe(canvas.getByText('Read-only identifier from the source library.').id)
  expect((canvas.getByLabelText('Native checkbox') as HTMLInputElement).checked).toBe(true)
  expect((canvas.getByLabelText('Native radio') as HTMLInputElement).checked).toBe(true)
  expect((canvas.getByLabelText('Disabled option') as HTMLInputElement).disabled).toBe(true)
  expect(canvas.getByLabelText('Native select')).toBeTruthy()
  expect(canvas.getByLabelText('Notes')).toBeTruthy()

  const disclosure = canvas.getByText('Open disclosure').closest('details')
  expect(disclosure?.open).toBe(true)
  expect(canvas.getByText('Preferences could not be saved. Review the draft and retry.').getAttribute('role')).toBe('alert')
  expect(canvas.getByRole('button', { name: 'Retry' })).toBeTruthy()
  expect(canvas.getByRole('listbox', { name: 'Option example' })).toBeTruthy()
  expect(canvas.getByRole('option', { name: 'Highlighted option' }).getAttribute('data-highlighted')).not.toBeNull()
  expect(canvas.getByRole('option', { name: /Selected option/ }).getAttribute('aria-selected')).toBe('true')
  expect(canvas.getByRole('option', { name: 'Disabled option' }).getAttribute('aria-disabled')).toBe('true')

  const focusTarget = canvas.getByRole('button', { name: 'Focus target' })
  focusTarget.focus()
  expect(document.activeElement).toBe(focusTarget)
  await userEvent.hover(canvas.getByRole('button', { name: 'Hover target' }))

  const theme = focusTarget.closest<HTMLElement>('.theme')
  const narrow = window.matchMedia('(max-width:700px)').matches || window.matchMedia('(pointer:coarse)').matches
  const expected = narrow ? 40 : theme?.dataset.density === 'comfortable' ? 36 : 32
  expect(Math.round(focusTarget.getBoundingClientRect().height)).toBe(expected)
  expect(Math.round(canvas.getByRole('button', { name: 'Compact action' }).getBoundingClientRect().height)).toBe(expected)
}

const meta = {
  title: 'Shared/Theme',
  component: Theme,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: {
    mode: {
      control: { type: 'select' },
      options: ['dark', 'light'],
    },
    density: {
      control: { type: 'select' },
      options: ['compact', 'comfortable'],
    },
    children: { control: false },
  },
  args: {
    mode: 'dark',
    density: 'compact',
    children: sample,
  },
  play: verifyFoundations,
} satisfies Meta<typeof Theme>

export default meta
type Story = StoryObj<typeof meta>

export const GraphiteCompact: Story = {}

export const GraphiteComfortable: Story = {
  args: { density: 'comfortable' },
}

export const LightCompact: Story = {
  args: { mode: 'light' },
}

export const LightComfortable: Story = {
  args: { mode: 'light', density: 'comfortable' },
}
