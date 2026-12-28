import React, { useCallback, useRef, useState } from 'react';
import { ComingSoonDialog } from './ComingSoonDialog.tsx';

interface ComingSoonButtonProps {
  featureId: string;
  className?: string;
  title?: string;
  ariaLabel?: string;
  navigate?: (path: string) => void;
  children: React.ReactNode;
}

/** A button that opens the "Coming soon" window for one feature, and gives the focus back when it closes. */
export const ComingSoonButton: React.FC<ComingSoonButtonProps> = ({
  featureId,
  className,
  title,
  ariaLabel,
  navigate,
  children
}) => {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    buttonRef.current?.focus();
  }, []);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        data-soon={featureId}
        className={className}
        title={title}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {children}
      </button>
      <ComingSoonDialog featureId={open ? featureId : null} onClose={close} navigate={navigate} />
    </>
  );
};
