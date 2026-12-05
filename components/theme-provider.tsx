'use client'

import * as React from 'react'
import {
  ThemeProvider as NextThemesProvider,
  type ThemeProviderProps,
  useTheme,
} from 'next-themes'

function NormalizeAppearance() {
  const { theme, setTheme } = useTheme()
  React.useEffect(() => {
    if (theme && theme !== 'light' && theme !== 'dark') setTheme('light')
  }, [theme, setTheme])
  return null
}

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return <NextThemesProvider {...props}><NormalizeAppearance />{children}</NextThemesProvider>
}
