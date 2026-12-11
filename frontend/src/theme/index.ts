import { alpha, createTheme, type ThemeOptions } from '@mui/material/styles'
import type { PaletteMode } from '@mui/material'
import type { PaletteOptions } from '@mui/material/styles'

const colors = {
  ink: '#14373A',
  inkSoft: '#5C7577',
  inkMuted: '#7B9193',
  white: '#FFFFFF',
  mist: '#F6FFFD',
  mint: '#E8FBF8',
  mintSoft: '#F2FEFC',
  teal: '#12B7A6',
  tealDark: '#0A9386',
  cyan: '#2DA8F6',
  cyanDark: '#187EC0',
  divider: 'rgba(20, 55, 58, 0.09)',
  dividerStrong: 'rgba(20, 55, 58, 0.16)',
  shadow: 'rgba(17, 63, 66, 0.08)',
  darkBg: '#082225',
  darkSurface: '#0E2D31',
  darkSurfaceAlt: '#13363B',
  darkText: '#E7FBFA',
  darkDivider: 'rgba(173, 245, 240, 0.16)',
}

const createPaletteOptions = (mode: PaletteMode): PaletteOptions => {
  if (mode === 'light') {
    return {
      mode,
      primary: {
        main: colors.teal,
        dark: colors.tealDark,
        contrastText: colors.white,
      },
      secondary: {
        main: colors.cyan,
        dark: colors.cyanDark,
        contrastText: colors.white,
      },
      background: {
        default: colors.white,
        paper: colors.white,
      },
      divider: colors.divider,
      text: {
        primary: colors.ink,
        secondary: colors.inkSoft,
      },
      action: {
        hover: 'rgba(18, 183, 166, 0.05)',
        selected: 'rgba(18, 183, 166, 0.08)',
        disabledBackground: 'rgba(20, 55, 58, 0.06)',
      },
    }
  }

  return {
    mode,
    primary: {
      main: '#39D0C0',
      dark: '#1FB4A6',
      contrastText: colors.darkBg,
    },
    secondary: {
      main: '#63C6FF',
      dark: '#3EADEB',
      contrastText: colors.darkBg,
    },
    background: {
      default: colors.darkBg,
      paper: colors.darkSurface,
    },
    divider: colors.darkDivider,
    text: {
      primary: colors.darkText,
      secondary: alpha(colors.darkText, 0.72),
    },
    action: {
      hover: 'rgba(57, 208, 192, 0.08)',
      selected: 'rgba(57, 208, 192, 0.14)',
      disabledBackground: 'rgba(231, 251, 250, 0.08)',
    },
  }
}

const typography: ThemeOptions['typography'] = {
  fontFamily: '"Public Sans", "Segoe UI", sans-serif',
  h3: {
    fontWeight: 700,
    fontSize: '2.2rem',
    lineHeight: 1.08,
    letterSpacing: '-0.03em',
  },
  h4: {
    fontWeight: 700,
    fontSize: '1.8rem',
    lineHeight: 1.12,
    letterSpacing: '-0.02em',
  },
  h5: {
    fontWeight: 700,
    fontSize: '1.28rem',
    lineHeight: 1.2,
  },
  h6: {
    fontWeight: 700,
    fontSize: '1.02rem',
    lineHeight: 1.25,
  },
  subtitle1: {
    fontSize: '0.94rem',
    fontWeight: 600,
  },
  subtitle2: {
    fontSize: '0.84rem',
    fontWeight: 700,
    letterSpacing: '0.01em',
  },
  body1: {
    fontSize: '0.94rem',
    lineHeight: 1.6,
  },
  body2: {
    fontSize: '0.84rem',
    lineHeight: 1.55,
  },
  caption: {
    fontSize: '0.74rem',
    lineHeight: 1.45,
  },
  button: {
    textTransform: 'none',
    fontWeight: 700,
    fontSize: '0.86rem',
    letterSpacing: 0,
  },
}

const createComponentOverrides = (mode: PaletteMode): ThemeOptions['components'] => {
  const isLight = mode === 'light'
  const surface = isLight ? colors.white : colors.darkSurface
  const surfaceAlt = isLight ? colors.mist : colors.darkSurfaceAlt
  const textPrimary = isLight ? colors.ink : colors.darkText
  const line = isLight ? colors.divider : colors.darkDivider
  const strongLine = isLight ? colors.dividerStrong : 'rgba(173, 245, 240, 0.24)'
  const paperShadow = isLight
    ? '0 12px 32px rgba(17, 63, 66, 0.07)'
    : '0 18px 44px rgba(0, 0, 0, 0.28)'

  return {
    MuiCssBaseline: {
      styleOverrides: {
        ':root': {
          colorScheme: mode,
        },
        body: {
          margin: 0,
          minHeight: '100vh',
          backgroundColor: isLight ? colors.white : colors.darkBg,
          backgroundImage: isLight
            ? 'linear-gradient(180deg, #FFFFFF 0%, #F8FFFE 54%, #F2FCFF 100%)'
            : 'linear-gradient(180deg, #082225 0%, #0C2B2F 56%, #10333A 100%)',
          color: textPrimary,
        },
        '#root': {
          minHeight: '100vh',
          backgroundColor: 'transparent',
        },
        '.MuiPaper-root, .MuiButton-root, .MuiIconButton-root, .MuiOutlinedInput-root, .MuiChip-root, .MuiAlert-root, .MuiDialog-paper, .MuiAvatar-root, .MuiDataGrid-root, .MuiDataGrid-columnHeaders': {
          borderRadius: '0 !important',
        },
        '::selection': {
          backgroundColor: isLight ? alpha(colors.teal, 0.18) : alpha('#63C6FF', 0.26),
          color: textPrimary,
        },
      },
    },
    MuiToolbar: {
      styleOverrides: {
        root: {
          minHeight: 64,
          '@media (min-width:600px)': {
            minHeight: 64,
          },
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: isLight ? alpha(colors.white, 0.92) : alpha(colors.darkSurface, 0.9),
          backgroundImage: 'none',
          color: textPrimary,
          borderBottom: `1px solid ${line}`,
          boxShadow: isLight
            ? '0 8px 24px rgba(17, 63, 66, 0.05)'
            : '0 10px 28px rgba(0, 0, 0, 0.22)',
          backdropFilter: 'blur(16px)',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundColor: surface,
          backgroundImage: isLight
            ? 'linear-gradient(180deg, #FFFFFF 0%, #FBFFFE 100%)'
            : 'linear-gradient(180deg, #0E2D31 0%, #13363B 100%)',
          color: textPrimary,
          borderRight: `1px solid ${line}`,
          boxShadow: 'none',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          border: 'none',
          backgroundColor: surface,
          backgroundImage: 'none',
          color: textPrimary,
          boxShadow: paperShadow,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          border: 'none',
          backgroundColor: surface,
          backgroundImage: 'none',
          boxShadow: paperShadow,
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          minHeight: 36,
          borderRadius: 0,
          paddingInline: 14,
          paddingBlock: 7,
          boxShadow: 'none',
        },
        containedPrimary: {
          background: `linear-gradient(135deg, ${colors.teal} 0%, ${colors.cyan} 100%)`,
          color: colors.white,
          '&:hover': {
            background: `linear-gradient(135deg, ${colors.tealDark} 0%, ${colors.cyanDark} 100%)`,
            boxShadow: 'none',
          },
        },
        containedSecondary: {
          background: `linear-gradient(135deg, ${colors.cyan} 0%, ${colors.teal} 100%)`,
          color: colors.white,
          '&:hover': {
            background: `linear-gradient(135deg, ${colors.cyanDark} 0%, ${colors.tealDark} 100%)`,
            boxShadow: 'none',
          },
        },
        outlined: {
          borderColor: strongLine,
          color: textPrimary,
          backgroundColor: alpha(surfaceAlt, isLight ? 0.72 : 0.34),
          '&:hover': {
            borderColor: isLight ? colors.teal : '#63C6FF',
            backgroundColor: isLight ? alpha(colors.teal, 0.06) : alpha('#63C6FF', 0.12),
          },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 0,
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        size: 'small',
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          backgroundColor: isLight ? colors.white : colors.darkSurfaceAlt,
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: strongLine,
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: isLight ? colors.teal : '#63C6FF',
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: isLight ? colors.teal : '#63C6FF',
            borderWidth: 1,
          },
        },
        input: {
          paddingBlock: 10,
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontSize: '0.86rem',
          fontWeight: 500,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          fontWeight: 700,
        },
      },
    },
    MuiAvatar: {
      styleOverrides: {
        root: {
          borderRadius: 0,
        },
      },
    },
    MuiDivider: {
      styleOverrides: {
        root: {
          borderColor: line,
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 0,
          boxShadow: isLight
            ? '0 26px 60px rgba(17, 63, 66, 0.12)'
            : '0 26px 60px rgba(0, 0, 0, 0.36)',
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          paddingBottom: 14,
          borderBottom: `1px solid ${line}`,
        },
      },
    },
    MuiDialogContent: {
      styleOverrides: {
        dividers: {
          borderTopColor: line,
          borderBottomColor: line,
        },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: {
          padding: 16,
          borderTop: `1px solid ${line}`,
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          borderRadius: 0,
          fontSize: '0.72rem',
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          alignItems: 'center',
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 0,
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          minHeight: 38,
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
      borderRadius: 0,
    },
    components: createComponentOverrides(mode),
  }

  return createTheme(themeOptions)
}

export type AppTheme = ReturnType<typeof createAppTheme>
