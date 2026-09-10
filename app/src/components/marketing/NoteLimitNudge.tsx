import { ChibiTigerNudge } from '@/components/shared/ChibiTigerNudge';

interface NoteLimitNudgeProps {
  open: boolean;
  onClose: () => void;
}

export function NoteLimitNudge({ open, onClose }: NoteLimitNudgeProps) {
  return (
    <ChibiTigerNudge
      open={open}
      onClose={onClose}
      ariaLabel="This board is at the web's card ceiling"
      tigerVariant="holding-notes"
      title="this board's pretty full."
      description="you've got 50 cards here. delete one to make room."
      primary={{
        label: 'got it',
        onClick: onClose,
      }}
    />
  );
}
