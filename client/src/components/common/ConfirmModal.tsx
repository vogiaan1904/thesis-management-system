import { ReactNode } from 'react';
import Modal from './Modal';
import Button from './Button';
import { AlertTriangle, Trash2, Info, CheckCircle } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string | ReactNode;
  details?: ReactNode;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'info' | 'confirm';
  isLoading?: boolean;
}

export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  details,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger',
  isLoading = false,
}: ConfirmModalProps) {
  const variantConfig = {
    danger: {
      icon: Trash2,
      iconColor: 'text-[#7C2946]',
      iconBg: 'bg-[#7C2946]/5',
      buttonVariant: 'danger' as const,
    },
    warning: {
      icon: AlertTriangle,
      iconColor: 'text-[#7C2946]',
      iconBg: 'bg-[#7C2946]/5',
      buttonVariant: 'primary' as const,
    },
    info: {
      icon: Info,
      iconColor: 'text-gray-400',
      iconBg: 'bg-gray-50',
      buttonVariant: 'primary' as const,
    },
    confirm: {
      icon: CheckCircle,
      iconColor: 'text-[#7C2946]',
      iconBg: 'bg-[#7C2946]/5',
      buttonVariant: 'primary' as const,
    },
  };

  const config = variantConfig[variant];
  const IconComponent = config.icon;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm">
      <div className="space-y-4">
        {/* Primary message with icon */}
        <div className="flex items-start gap-3">
          <div className={`${config.iconBg} rounded-lg p-2 flex-shrink-0`}>
            <IconComponent className={`h-5 w-5 ${config.iconColor}`} strokeWidth={1.5} />
          </div>
          <div className="text-sm text-gray-600 pt-1.5">{message}</div>
        </div>

        {/* Optional details section */}
        {details && (
          <div className="rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-100">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Details</p>
            </div>
            <div className="px-4 py-3 text-sm text-gray-600">{details}</div>
          </div>
        )}

        <div className="flex justify-end space-x-3 pt-2 border-t border-gray-100">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isLoading}
          >
            {cancelText}
          </Button>
          <Button
            variant={config.buttonVariant}
            onClick={onConfirm}
            isLoading={isLoading}
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

