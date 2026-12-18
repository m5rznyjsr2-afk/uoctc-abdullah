import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { CartItem as CartItemType } from '@salla.sa/twilight-theme-engine/types';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';

/** How long the field waits after the last key before it saves. Leaving the field saves at once. */
export const NOTE_SAVE_DELAY = 1000;

type NoteStatus = 'idle' | 'saving' | 'saved' | 'error' | 'invalid';

interface CartItemNoteProps {
  item: CartItemType;
  /** The item's form. The note is saved with the rest of it: id, quantity and options. */
  formRef: React.RefObject<HTMLFormElement | null>;
  /** The row is being removed: nothing more is sent. */
  disabled?: boolean;
}

/**
 * The customer's note for one cart item, shown for products that accept one (`can_add_note`).
 *
 * Salla keeps the note on the cart item (`notes`, /data/cart) and the order takes it from there.
 * It is saved as Salla's Twig cart saves it: the whole item form, with its `notes` field, goes to
 * `salla.cart.updateItem` (/sdk/cart, /sdk/forms). That happens a second after the last key, or
 * when the field is left. Checkout (`cart::submitting`, /sdk/cart) waits for a save still on its
 * way, so "Complete order" pressed right after typing keeps the note.
 */
export function CartItemNote({ item, formRef, disabled = false }: CartItemNoteProps) {
  const { t } = useTranslation();
  const baseId = useId();
  const fieldId = `${baseId}-note`;
  const hintId = `${baseId}-hint`;
  const statusId = `${baseId}-status`;
  const cartNote = item.notes ?? '';

  const [note, setNote] = useState(cartNote);
  const [status, setStatus] = useState<NoteStatus>('idle');
  /** What the field holds now. */
  const noteRef = useRef(cartNote);
  /** The note last sent, or the cart's own. `null` after a failed save: send it again. */
  const sentRef = useRef<string | null>(cartNote);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Numbers the saves, so only the latest one sets the status. */
  const attempt = useRef(0);
  /** The latest save still on its way. The SDK sends one item's updates in order. */
  const pending = useRef<Promise<void> | null>(null);
  const focused = useRef(false);
  const disabledRef = useRef(disabled);

  const cancelTimer = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
  }, []);

  const save = useCallback((): Promise<void> => {
    cancelTimer();
    const value = noteRef.current;
    if (disabledRef.current || value === sentRef.current) {
      return pending.current ?? Promise.resolve();
    }
    const form = formRef.current;
    // Like a quantity change, the note goes with the item's options, which the API requires.
    if (!form || !form.checkValidity()) {
      setStatus('invalid');
      return Promise.resolve();
    }
    const cart = window.salla?.cart;
    if (!cart) {
      setStatus('error');
      return Promise.resolve();
    }
    const payload = new FormData(form);
    payload.set('notes', value);
    const id = ++attempt.current;
    sentRef.current = value;
    setStatus('saving');
    const request = cart.updateItem(payload).then(
      () => {
        if (id === attempt.current) setStatus(noteRef.current === value ? 'saved' : 'idle');
      },
      () => {
        if (id !== attempt.current) return;
        sentRef.current = null;
        setStatus('error');
      }
    );
    pending.current = request;
    void request.finally(() => {
      if (pending.current === request) pending.current = null;
    });
    return request;
  }, [cancelTimer, formRef]);

  // A row being removed sends nothing more, not even a save already waiting for its second.
  useEffect(() => {
    disabledRef.current = disabled;
    if (disabled) cancelTimer();
  }, [cancelTimer, disabled]);
  useEffect(() => cancelTimer, [cancelTimer]);

  // A refetched cart brings the saved note. Take it only while the field is not in use and holds
  // nothing unsaved, so text never moves under the cursor (the store may trim it, say).
  useEffect(() => {
    if (focused.current || timer.current !== undefined || pending.current) return;
    if (noteRef.current !== sentRef.current) return;
    noteRef.current = cartNote;
    sentRef.current = cartNote;
    setNote(cartNote);
  }, [cartNote]);

  // Checkout first sends what the field holds and waits for it: the SDK awaits this event's
  // listeners before it checks the cart.
  useEffect(() => {
    const beforeCheckout = () => save();
    window.salla?.event?.on?.('cart::submitting', beforeCheckout);
    return () => {
      window.salla?.event?.off?.('cart::submitting', beforeCheckout);
    };
  }, [save]);

  const onChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    noteRef.current = e.target.value;
    setNote(e.target.value);
    // "Saved" would be stale now. An error stays until the next try reports.
    setStatus((current) => (current === 'saved' ? 'idle' : current));
    cancelTimer();
    if (disabledRef.current) return;
    timer.current = setTimeout(() => void save(), NOTE_SAVE_DELAY);
  };

  const retry = () => {
    // Points at the option that still needs a value, as a quantity change does.
    if (status === 'invalid' && !formRef.current?.reportValidity()) return;
    sentRef.current = null;
    void save();
  };

  const message: Record<Exclude<NoteStatus, 'idle'>, string> = {
    saving: t('pages.cart.note_saving'),
    saved: t('pages.cart.note_saved'),
    error: t('pages.cart.note_error'),
    invalid: t('pages.cart.note_needs_options'),
  };
  const failed = status === 'error' || status === 'invalid';

  return (
    <div className="cart-item-note">
      <label htmlFor={fieldId} className="cart-item-note__label">
        {t('pages.cart.note_label')}
        <span className="sr-only"> ({item.product_name})</span>
      </label>
      <textarea
        id={fieldId}
        name="notes"
        rows={2}
        className="form-input cart-item-note__field"
        value={note}
        disabled={disabled}
        aria-describedby={`${hintId} ${statusId}`}
        onChange={onChange}
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
          void save();
        }}
      />
      <div className="cart-item-note__foot">
        <p id={hintId} className="cart-item-note__hint">
          {t('pages.cart.note_hint')}
        </p>
        <p id={statusId} role="status" className="cart-item-note__status" data-state={status}>
          {status === 'idle' ? '' : message[status]}
        </p>
        {failed && (
          <button type="button" className="cart-item-note__retry" onClick={retry}>
            {t('pages.cart.note_retry')}
          </button>
        )}
      </div>
    </div>
  );
}
