import { ChibiTigerNudge } from '@/components/shared/ChibiTigerNudge';

interface BoardLimitNudgeProps {
  open: boolean;
  onClose: () => void;
}

export function BoardLimitNudge({ open, onClose }: BoardLimitNudgeProps) {
  return (
    <ChibiTigerNudge
      open={open}
      onClose={onClose}
      ariaLabel="You've hit the web's board limit"
      tigerVariant="holding-notes"
      title="you've made three boards here."
      description="Nook is staying small for now. Open an existing board or delete one you no longer need."
      primary={{
        label: 'open an existing board',
        onClick: onClose,
      }}
    />
  );
}
