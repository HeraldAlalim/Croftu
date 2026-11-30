import { useState, useRef, useEffect, useCallback } from 'react';
import './StaffPinPromptModal.css';

export default function StaffPinPromptModal({
  isOpen,
  title = 'Staff PIN Required',
  description = 'This section is restricted to internal staff. Please enter your 4-to-6 digit security PIN to continue.',
  onVerify,
  onCancel,
}) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isShaking, setIsShaking] = useState(false);
  const hiddenInputRef = useRef(null);

  // Reset state when modal opens
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      setPin('');
      setError('');
      setIsShaking(false);
      hiddenInputRef.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [isOpen]);

  const triggerError = useCallback((message) => {
    setError(message);
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 500);
    setPin('');
    hiddenInputRef.current?.focus();
  }, []);

  const handleSubmit = useCallback((e) => {
    if (e) e.preventDefault();
    if (pin.length < 4) {
      triggerError('Please enter at least 4 digits.');
      return;
    }

    const success = onVerify(pin);
    if (!success) {
      triggerError('Incorrect PIN. Please try again.');
    }
  }, [pin, onVerify, triggerError]);

  const handleKeyPress = (digit) => {
    if (pin.length < 6) {
      const nextPin = pin + digit;
      setPin(nextPin);
      setError('');
      // Auto-submit if reaches 6 digits
      if (nextPin.length === 6) {
        setTimeout(() => {
          const success = onVerify(nextPin);
          if (!success) {
            triggerError('Incorrect PIN. Please try again.');
          }
        }, 100);
      }
    }
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
    setError('');
  };

  const handleClear = () => {
    setPin('');
    setError('');
    hiddenInputRef.current?.focus();
  };

  // Keyboard navigation
  const handleKeyDown = (e) => {
    if (e.key === 'Escape' && onCancel) {
      onCancel();
    } else if (e.key === 'Enter') {
      handleSubmit();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="pin-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
      onKeyDown={handleKeyDown}
    >
      <div className={`pin-modal-card ${isShaking ? 'shake' : ''}`}>
        <div className="pin-modal-icon-badge" aria-hidden="true">
          <span className="ui-icon ui-icon-shield" aria-hidden="true" />
        </div>

        <h2 id="pin-modal-title" className="pin-modal-title">
          {title}
        </h2>

        <p className="pin-modal-desc">
          {description}
        </p>

        {/* Hidden input for desktop keyboard typing */}
        <input
          ref={hiddenInputRef}
          type="password"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          value={pin}
          onChange={(e) => {
            const val = e.target.value.replace(/\D/g, '');
            if (val.length <= 6) {
              setPin(val);
              setError('');
            }
          }}
          className="pin-hidden-input"
          aria-label="Staff Security PIN"
          autoFocus
        />

        {/* Visual PIN cells (shows 4 to 6 slots) */}
        <div
          className="pin-display-row"
          onClick={() => hiddenInputRef.current?.focus()}
          title="Click to enter PIN"
        >
          {[0, 1, 2, 3, 4, 5].map((index) => {
            const isFilled = index < pin.length;
            const isActive = index === pin.length;
            return (
              <div
                key={index}
                className={`pin-dot-cell ${isFilled ? 'filled' : ''} ${isActive ? 'active' : ''}`}
              >
                {isFilled ? '•' : ''}
              </div>
            );
          })}
        </div>

        {error && (
          <div className="pin-modal-error" role="alert">
            {error}
          </div>
        )}

        {/* Touch-Friendly Numeric Keypad */}
        <div className="pin-keypad-grid" aria-label="PIN Keypad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              className="pin-keypad-btn"
              onClick={() => handleKeyPress(digit)}
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            className="pin-keypad-btn action-btn"
            onClick={handleClear}
            title="Clear all digits"
          >
            Clear
          </button>
          <button
            type="button"
            className="pin-keypad-btn"
            onClick={() => handleKeyPress('0')}
          >
            0
          </button>
          <button
            type="button"
            className="pin-keypad-btn action-btn"
            onClick={handleBackspace}
            title="Backspace"
            aria-label="Backspace"
          >
            ⌫
          </button>
        </div>

        {/* Action Buttons */}
        <div className="pin-modal-actions">
          {onCancel && (
            <button
              type="button"
              className="pin-action-btn pin-action-btn--secondary"
              onClick={onCancel}
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            className="pin-action-btn pin-action-btn--primary"
            onClick={handleSubmit}
            disabled={pin.length < 4}
          >
            Unlock →
          </button>
        </div>
      </div>
    </div>
  );
}
