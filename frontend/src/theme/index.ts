import { createTheme, type ThemeOptions } from '@mui/material/styles'
import type { PaletteMode } from '@mui/material'
import type { PaletteOptions } from '@mui/material/styles'

const baseColors = {
  navyDark: '#0A1931',
  navy: '#052659',
  bluePrimary: '#5483B3',
  blueSoft: '#7DA0CA',
  blueLight: '#C1E8FF',
  cloud: '#F6FAFD',
}

const createPaletteOptions = (mode: PaletteMode): PaletteOptions => {
  if (mode === 'light') {
    return {
      mode,
      primary: {
        main: baseColors.navyDark,
        contrastText: baseColors.cloud,
      },
      secondary: {
        main: baseColors.bluePrimary,
        contrastText: baseColors.cloud,
      },
      background: {
        default: baseColors.cloud,
        paper: '#FFFFFF',
      },
      divider: 'rgba(10, 25, 49, 0.12)',
      text: {
        primary: baseColors.navyDark,
        secondary: baseColors.bluePrimary,
      },
    }
  }

  return {
    mode,
    primary: {
      main: baseColors.blueLight,
      contrastText: baseColors.navyDark,
    },
    secondary: {
      main: baseColors.blueSoft,
      contrastText: baseColors.navyDark,
    },
    background: {
      default: baseColors.navyDark,
      paper: baseColors.navy,
    },
    divider: 'rgba(193, 232, 255, 0.24)',
    text: {
      primary: baseColors.blueLight,
      secondary: baseColors.blueSoft,
    },
  }
}

const typography: ThemeOptions['typography'] = {
  fontFamily: '"Poppins", "Roboto", sans-serif',
  h1: { fontWeight: 600 },
  h2: { fontWeight: 600 },
  h4: { fontWeight: 600 },
  button: {
    textTransform: 'none',
    fontWeight: 600,
  },
}

const createComponentOverrides = (mode: PaletteMode): ThemeOptions['components'] => {
  const isLight = mode === 'light'

  return {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: isLight ? baseColors.cloud : baseColors.navyDark,
          color: isLight ? baseColors.navyDark : baseColors.blueLight,
          margin: 0,
          minHeight: '100vh',
          position: 'relative',
        },
        '#root': {
          minHeight: '100vh',
          backgroundColor: 'transparent',
        },
        '::selection': {
          background: isLight ? baseColors.blueLight : baseColors.bluePrimary,
          color: isLight ? baseColors.navyDark : baseColors.navyDark,
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: isLight ? '#FFFFFF' : baseColors.navy,
          color: isLight ? baseColors.navyDark : baseColors.blueLight,
          boxShadow: isLight
            ? '0 4px 18px rgba(10, 25, 49, 0.12)'
            : '0 4px 18px rgba(193, 232, 255, 0.12)',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 999,
          fontWeight: 600,
          paddingInline: 20,
          paddingBlock: 10,
        },
        containedPrimary: {
          background: isLight
            ? `linear-gradient(135deg, ${baseColors.navyDark} 0%, ${baseColors.bluePrimary} 100%)`
            : `linear-gradient(135deg, ${baseColors.bluePrimary} 0%, ${baseColors.blueLight} 100%)`,
          boxShadow: isLight
            ? '0 10px 24px rgba(10, 25, 49, 0.25)'
            : '0 10px 24px rgba(193, 232, 255, 0.18)',
          '&:hover': {
            background: isLight
              ? `linear-gradient(135deg, ${baseColors.navy} 0%, ${baseColors.blueSoft} 100%)`
              : `linear-gradient(135deg, ${baseColors.blueSoft} 0%, ${baseColors.blueLight} 100%)`,
            boxShadow: isLight
              ? '0 12px 28px rgba(10, 25, 49, 0.28)'
              : '0 12px 28px rgba(193, 232, 255, 0.22)',
          },
        },
        outlined: {
          borderColor: isLight ? 'rgba(10, 25, 49, 0.12)' : 'rgba(193, 232, 255, 0.3)',
          color: isLight ? baseColors.navyDark : baseColors.blueLight,
          '&:hover': {
            borderColor: isLight ? baseColors.bluePrimary : baseColors.blueLight,
            backgroundColor: isLight ? baseColors.blueLight : 'rgba(84, 131, 179, 0.16)',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 20,
          border: isLight
            ? '1px solid rgba(10, 25, 49, 0.08)'
            : '1px solid rgba(193, 232, 255, 0.18)',
          backgroundColor: isLight ? '#FFFFFF' : baseColors.navy,
          color: isLight ? baseColors.navyDark : baseColors.blueLight,
          boxShadow: isLight
            ? '0 18px 40px -20px rgba(10, 25, 49, 0.35)'
            : '0 20px 45px -20px rgba(12, 74, 110, 0.45)',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundColor: isLight ? '#FFFFFF' : baseColors.navy,
          color: isLight ? baseColors.navyDark : baseColors.blueLight,
          borderRight: isLight
            ? '1px solid rgba(10, 25, 49, 0.08)'
            : '1px solid rgba(193, 232, 255, 0.14)',
        },
      },
    },
  }
}

export const createAppTheme = (mode: PaletteMode) => {
  const palette = createPaletteOptions(mode)

  const themeOptions: ThemeOptions = {
    palette,
    typography,
    shape: {
      borderRadius: 12,
    },
    components: createComponentOverrides(mode),
  }

  return createTheme(themeOptions)
}

export type AppTheme = ReturnType<typeof createAppTheme>
