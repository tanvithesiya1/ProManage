import React, { useEffect, useState } from 'react';

const ActionDialog = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  requireText = false,
  textLabel = 'Reason',
  textPlaceholder = '',
  initialValue = '',
  loading = false,
  onConfirm,
  onCancel
}) => {
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (open) setValue(initialValue);
  }, [open, initialValue]);

  if (!open) return null;

  const confirmClass = confirmVariant === 'danger' ? 'btn btn-danger' : 'btn btn-primary';
  const isInvalid = requireText && !value.trim();

  return (
    <div className="modal-overlay">
      <div className="w-full max-w-lg rounded-xl border border-dark-300 bg-dark-100 p-6 shadow-xl">
        <h3 className="text-xl font-semibold text-dark-800">{title}</h3>
        {message ? <p className="mt-2 text-sm text-dark-500">{message}</p> : null}

        {requireText && (
          <div className="mt-4">
            <label className="block text-sm text-dark-500 mb-2">{textLabel}</label>
            <textarea
              value={value}
              onChange={(event) => setValue(event.target.value)}
              className="input min-h-[120px]"
              placeholder={textPlaceholder}
              maxLength={500}
            />
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={confirmClass}
            onClick={() => onConfirm(value)}
            disabled={loading || isInvalid}
          >
            {loading ? 'Please wait...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ActionDialog;
