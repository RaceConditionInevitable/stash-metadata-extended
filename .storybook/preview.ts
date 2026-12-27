import { definePreview } from '@storybook/svelte-vite'
import addonA11y from '@storybook/addon-a11y'
import addonDocs from '@storybook/addon-docs'
import addonThemes, { withThemeByDataAttribute } from '@storybook/addon-themes'

import ThemeDecorator from './ThemeDecorator.svelte'
import { configureMockBackend, type SmxMockOptions } from './mockBackend'
import './preview.css'

export default definePreview({
  addons: [addonA11y(), addonDocs(), addonThemes()],
  decorators: [
    (story, context) => {
      const mode = context.globals.theme === 'Light' ? 'light' : 'dark'
      const density = context.globals.density === 'comfortable' ? 'comfortable' : 'compact'
      const smxMock = (context.parameters?.smxMock ?? {}) as SmxMockOptions
      configureMockBackend({ ...smxMock, theme: mode, density })
      return {
        Component: ThemeDecorator,
        props: { mode, density },
      }
    },
    withThemeByDataAttribute({
      themes: { Dark: 'dark', Light: 'light' },
      defaultTheme: 'Dark',
      attributeName: 'data-theme',
    }),
  ],
  initialGlobals: {
    theme: 'Dark',
    density: 'compact',
  },
  globalTypes: {
    density: {
      name: 'Density',
      description: 'Component density',
      toolbar: {
        icon: 'circlehollow',
        items: [
          { value: 'compact', title: 'Compact' },
          { value: 'comfortable', title: 'Comfortable' },
        ],
        dynamicTitle: true,
      },
    },
  },
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
})
