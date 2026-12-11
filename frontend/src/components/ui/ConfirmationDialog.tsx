import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import Stack from '@mui/material/Stack'
import CircularProgress from '@mui/material/CircularProgress'
import type { ButtonProps } from '@mui/material/Button'

interface ConfirmationDialogProps {
  open: boolean
  title: string
  description: string
  onClose: () => void
  onConfirm: () => void | Promise<void>
  confirmLabel?: string
  cancelLabel?: string
  confirmColor?: ButtonProps['color']
  loading?: boolean
  tone?: 'default' | 'warning' | 'danger'
}

const toneLabel: Record<NonNullable<ConfirmationDialogProps['tone']>, string> = {
  default: 'Konfirmasi Aksi',
  warning: 'Perlu Tinjauan',
  danger: 'Aksi Destruktif',
}

export const ConfirmationDialog = ({
  open,
  title,
  description,
  onClose,
  onConfirm,
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  confirmColor = 'primary',
  loading = false,
  tone = 'default',
}: ConfirmationDialogProps) => {
  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onClose}
      scroll="paper"
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: {
          overflow: 'hidden',
          backgroundImage:
            'linear-gradient(180deg, rgba(18, 183, 166, 0.06) 0%, rgba(255, 255, 255, 0) 22%)',
        },
      }}
    >
      <DialogTitle sx={{ px: { xs: 2, md: 3 }, pt: { xs: 2, md: 2.5 }, pb: 1.25 }}>
        <Stack spacing={0.75}>
          <Typography
            variant="caption"
            color={tone === 'danger' ? 'error.main' : 'text.secondary'}
            sx={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700, lineHeight: 1.4, wordBreak: 'break-word' }}
          >
            {toneLabel[tone]}
          </Typography>
          <Typography variant="h6" sx={{ lineHeight: 1.2, wordBreak: 'break-word' }}>{title}</Typography>
        </Stack>
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 2, md: 3 }, pb: 1.5 }}>
        <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55, wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
          {description}
        </Typography>
      </DialogContent>
      <DialogActions
        sx={{
          px: { xs: 2, md: 3 },
          py: 2,
          flexDirection: { xs: 'column-reverse', sm: 'row' },
          alignItems: { xs: 'stretch', sm: 'center' },
          gap: 1,
          '& > :not(style) ~ :not(style)': { ml: 0 },
        }}
      >
        <Button onClick={onClose} color="inherit" disabled={loading} sx={{ width: { xs: '100%', sm: 'auto' } }}>
          {cancelLabel}
        </Button>
        <Button
          onClick={() => {
            void onConfirm()
          }}
          color={confirmColor}
          variant="contained"
          disabled={loading}
          startIcon={loading ? <CircularProgress size={18} /> : undefined}
          sx={{ width: { xs: '100%', sm: 'auto' } }}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default ConfirmationDialog
