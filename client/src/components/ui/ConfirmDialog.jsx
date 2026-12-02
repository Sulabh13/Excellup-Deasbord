import Modal from './Modal'
import Button from './Button'
import { AlertTriangle, HelpCircle } from 'lucide-react'

const variantConfig = {
  danger: {
    iconBg: 'bg-rose-100 text-rose-600',
    buttonVariant: 'danger',
    Icon: AlertTriangle,
  },
  warning: {
    iconBg: 'bg-amber-100 text-amber-600',
    buttonVariant: 'primary',
    Icon: AlertTriangle,
  },
  primary: {
    iconBg: 'bg-primary-100 text-primary-600',
    buttonVariant: 'primary',
    Icon: HelpCircle,
  },
}

const ConfirmDialog = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isLoading = false,
}) => {
  const cfg = variantConfig[variant] || variantConfig.danger
  const Icon = cfg.Icon

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm">
      <div className="flex flex-col items-center text-center gap-4">
        <div className={`w-14 h-14 rounded-full flex items-center justify-center ${cfg.iconBg}`}>
          <Icon className="w-7 h-7" aria-hidden="true" />
        </div>
        <p className="text-gray-600 text-sm leading-relaxed">{message}</p>
        <div className="flex gap-3 w-full mt-2">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={isLoading}
            className="flex-1"
          >
            {cancelLabel}
          </Button>
          <Button
            variant={cfg.buttonVariant}
            onClick={onConfirm}
            loading={isLoading}
            className="flex-1"
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export default ConfirmDialog
