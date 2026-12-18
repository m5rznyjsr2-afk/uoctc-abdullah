import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import type { CartItem as CartItemType } from '@salla.sa/twilight-theme-engine/types';
import type { UseCartItemRemovalOptions } from '@salla.sa/twilight-theme-engine/cart';
import { CartItem } from '../../../app/components/cart/CartItem';
import { NOTE_SAVE_DELAY } from '../../../app/components/cart/CartItemNote';

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const userState = { isLoggedIn: false };

vi.mock('@salla.sa/twilight-theme-engine/hooks/useUser', () => ({
  useUser: () => userState,
}));

// The remove → move-to-wishlist flow itself is the engine's (tested there); this file covers the wiring.
const removal = vi.hoisted(() => ({
  requestRemove: vi.fn(),
  options: undefined as undefined | UseCartItemRemovalOptions,
}));

vi.mock('@salla.sa/twilight-theme-engine/cart', () => ({
  useCartItemRemoval: (_item: CartItemType, options: UseCartItemRemovalOptions) => {
    removal.options = options;
    return { requestRemove: removal.requestRemove, prompt: <div data-testid="removal-prompt" /> };
  },
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks/useMoney', () => ({
  useMoney: () => ({ format: (amount: unknown) => String(amount) }),
}));

vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children }: { to: string; children?: unknown }) => (
    <a href={to}>{children as never}</a>
  ),
  Image: ({ alt }: { alt?: string }) => <img alt={alt} />,
}));

const item = {
  id: 1,
  product_id: 2,
  product_name: 'Product',
  product_image: '',
  url: '/p2',
  quantity: 1,
  price: 10,
  product_price: 10,
  total: 10,
  is_available: true,
  weight_label: '2 kg',
} as unknown as CartItemType;

describe('CartItem weight', () => {
  it("labels the weight with Twig's pages.products.weight key", () => {
    render(<CartItem item={item} />);
    expect(screen.getByText(/pages\.products\.weight/)).toBeTruthy();
    expect(screen.getByText('2 kg')).toBeTruthy();
  });
});

describe('CartItem quantity', () => {
  const updateItem = vi.fn(() => Promise.resolve());
  let originalSalla: unknown;

  beforeEach(() => {
    vi.useFakeTimers();
    originalSalla = (window as { salla?: unknown }).salla;
    (window as { salla?: unknown }).salla = { cart: { updateItem } };
  });

  afterEach(() => {
    vi.useRealTimers();
    (window as { salla?: unknown }).salla = originalSalla;
    updateItem.mockClear();
  });

  function renderWithOption(value: string) {
    const { container } = render(<CartItem item={item} />);
    const form = container.querySelector('form')!;
    const option = document.createElement('input');
    option.name = 'options[7]';
    option.required = true;
    option.value = value;
    form.appendChild(option);
    fireEvent.click(screen.getByLabelText('pages.products.quantity +'));
    act(() => void vi.advanceTimersByTime(400));
  }

  it("posts the whole item form, so the item's options go with the new quantity", () => {
    renderWithOption('Red');
    expect(updateItem).toHaveBeenCalledOnce();
    const payload = (updateItem.mock.calls[0] as unknown[])[0] as FormData;
    expect(payload.get('id')).toBe('1');
    expect(payload.get('quantity')).toBe('2');
    expect(payload.get('options[7]')).toBe('Red');
  });

  it('keeps the quantity in the item form, so an option change does not reset it to 1', () => {
    const { container } = render(<CartItem item={{ ...item, quantity: 3 }} />);
    expect(new FormData(container.querySelector('form')!).get('quantity')).toBe('3');
  });

  it('keeps the quantity and sends nothing while a required option is empty', async () => {
    renderWithOption('');
    await act(async () => {});
    expect(updateItem).not.toHaveBeenCalled();
    expect(screen.getByLabelText<HTMLInputElement>('pages.products.quantity').value).toBe('1');
  });

  const sentQuantities = () =>
    updateItem.mock.calls.map((call) => ((call as unknown[])[0] as FormData).get('quantity'));

  it('waits for a number when the box is cleared, instead of sending 1 and turning 5 into 15', async () => {
    render(<CartItem item={{ ...item, quantity: 3 }} />);
    const box = screen.getByLabelText<HTMLInputElement>('pages.products.quantity');

    fireEvent.change(box, { target: { value: '' } });
    act(() => void vi.advanceTimersByTime(400));
    expect(box.value).toBe('');
    expect(updateItem).not.toHaveBeenCalled();

    fireEvent.change(box, { target: { value: '5' } });
    await act(async () => void vi.advanceTimersByTime(400));
    expect(box.value).toBe('5');
    expect(sentQuantities()).toEqual(['5']);
  });

  it('treats a lone 0 like an empty box', async () => {
    render(<CartItem item={{ ...item, quantity: 3 }} />);
    const box = screen.getByLabelText<HTMLInputElement>('pages.products.quantity');

    fireEvent.change(box, { target: { value: '0' } });
    act(() => void vi.advanceTimersByTime(400));
    expect(box.value).toBe('0');
    expect(updateItem).not.toHaveBeenCalled();

    fireEvent.change(box, { target: { value: '04' } });
    await act(async () => void vi.advanceTimersByTime(400));
    expect(box.value).toBe('4');
    expect(sentQuantities()).toEqual(['4']);
  });

  it('puts the quantity back when the box is left empty', () => {
    render(<CartItem item={{ ...item, quantity: 3 }} />);
    const box = screen.getByLabelText<HTMLInputElement>('pages.products.quantity');

    fireEvent.change(box, { target: { value: '' } });
    fireEvent.blur(box);
    act(() => void vi.advanceTimersByTime(400));

    expect(box.value).toBe('3');
    expect(updateItem).not.toHaveBeenCalled();
  });

  it('shows the quantity again when + is pressed on a cleared box', async () => {
    render(<CartItem item={{ ...item, quantity: 3 }} />);
    const box = screen.getByLabelText<HTMLInputElement>('pages.products.quantity');

    fireEvent.change(box, { target: { value: '' } });
    fireEvent.click(screen.getByLabelText('pages.products.quantity +'));
    await act(async () => void vi.advanceTimersByTime(400));

    expect(box.value).toBe('4');
    expect(sentQuantities()).toEqual(['4']);
  });

  it('sends nothing when 12 is cleared one digit at a time, and puts 12 back on blur', async () => {
    render(<CartItem item={{ ...item, quantity: 12 }} />);
    const box = screen.getByLabelText<HTMLInputElement>('pages.products.quantity');

    fireEvent.change(box, { target: { value: '1' } });
    fireEvent.change(box, { target: { value: '' } });
    await act(async () => void vi.advanceTimersByTime(400));
    expect(updateItem).not.toHaveBeenCalled();

    fireEvent.blur(box);
    expect(box.value).toBe('12');
  });
});

describe('CartItem delete', () => {
  const deleteItem = vi.fn(() => Promise.resolve());
  let originalSalla: unknown;

  beforeEach(() => {
    originalSalla = (window as { salla?: unknown }).salla;
    (window as { salla?: unknown }).salla = { cart: { deleteItem } };
  });

  afterEach(() => {
    (window as { salla?: unknown }).salla = originalSalla;
    deleteItem.mockReset();
    deleteItem.mockResolvedValue(undefined);
    removal.requestRemove.mockClear();
    userState.isLoggedIn = false;
  });

  const onDelete = () => act(async () => void (await removal.options!.onDelete()));

  it('the trash button asks the engine to remove the item', () => {
    render(<CartItem item={item} />);
    fireEvent.click(screen.getByLabelText('common.elements.remove'));
    expect(removal.requestRemove).toHaveBeenCalledOnce();
    expect(deleteItem).not.toHaveBeenCalled();
  });

  it('renders the engine popup', () => {
    render(<CartItem item={item} />);
    expect(screen.getByTestId('removal-prompt')).toBeTruthy();
  });

  it('refetches through onMutated after a delete, keeping the row for the refetch to drop', async () => {
    const onMutated = vi.fn();
    const { container } = render(<CartItem item={item} onMutated={onMutated} />);
    await onDelete();
    expect(deleteItem).toHaveBeenCalledWith(1);
    expect(onMutated).toHaveBeenCalledOnce();
    expect(container.querySelector('#item-1')).toBeTruthy();
  });

  it('drops its own row after a delete when nothing refetches the cart', async () => {
    const { container } = render(<CartItem item={item} />);
    await onDelete();
    expect(deleteItem).toHaveBeenCalledWith(1);
    expect(container.querySelector('#item-1')).toBeNull();
  });

  it('rejects a failed delete, so the engine does not claim the item moved, and keeps the row usable', async () => {
    deleteItem.mockRejectedValueOnce(new Error('x'));
    const onMutated = vi.fn();
    const { container } = render(<CartItem item={item} onMutated={onMutated} />);
    await act(async () => {
      await expect(removal.options!.onDelete()).rejects.toThrow('x');
    });
    expect(onMutated).not.toHaveBeenCalled();
    expect(container.querySelector('#item-1')).toBeTruthy();
    expect(screen.getByLabelText<HTMLButtonElement>('common.elements.remove').disabled).toBe(false);
  });

  it('logged in: "-" at quantity 1 and typing 0 ask the engine to remove', () => {
    userState.isLoggedIn = true;
    render(<CartItem item={item} />);
    fireEvent.click(screen.getByLabelText('pages.products.quantity -'));
    const box = screen.getByLabelText('pages.products.quantity');
    fireEvent.change(box, { target: { value: '0' } });
    fireEvent.blur(box);
    expect(removal.requestRemove).toHaveBeenCalledTimes(2);
  });

  it('guests: "-" at quantity 1 stays disabled', () => {
    render(<CartItem item={item} />);
    const minus = screen.getByLabelText<HTMLButtonElement>('pages.products.quantity -');
    expect(minus.disabled).toBe(true);
    fireEvent.click(minus);
    expect(removal.requestRemove).not.toHaveBeenCalled();
  });

  it("gives the popup the theme's two buttons, wired to the engine actions", () => {
    render(<CartItem item={item} />);
    const moveToWishlist = vi.fn();
    const remove = vi.fn();
    render(<>{removal.options!.renderActions!({ moveToWishlist, remove })}</>);
    fireEvent.click(screen.getByText('pages.cart.move_to_wishlist'));
    fireEvent.click(screen.getByText('pages.cart.remove_item'));
    expect(moveToWishlist).toHaveBeenCalledOnce();
    expect(remove).toHaveBeenCalledOnce();
  });
});

describe('CartItem note', () => {
  const updateItem = vi.fn((_payload: FormData): Promise<void> => Promise.resolve());
  // `salla.event`, as the SDK's: the checkout step awaits what its listeners return.
  const listeners = new Map<string, (...args: unknown[]) => unknown>();
  const event = {
    on: vi.fn((name: string, callback: (...args: unknown[]) => unknown) => {
      listeners.set(name, callback);
    }),
    off: vi.fn((name: string, callback: (...args: unknown[]) => unknown) => {
      if (listeners.get(name) === callback) listeners.delete(name);
    }),
  };
  const noteItem = { ...item, can_add_note: true, notes: '' } as CartItemType;
  let originalSalla: unknown;

  beforeEach(() => {
    vi.useFakeTimers();
    originalSalla = (window as { salla?: unknown }).salla;
    (window as { salla?: unknown }).salla = { cart: { updateItem }, event };
  });

  afterEach(() => {
    vi.useRealTimers();
    (window as { salla?: unknown }).salla = originalSalla;
    updateItem.mockReset();
    updateItem.mockImplementation(() => Promise.resolve());
    listeners.clear();
  });

  const field = () => screen.getByLabelText<HTMLTextAreaElement>(/pages\.cart\.note_label/);
  const type = (text: string) => fireEvent.change(field(), { target: { value: text } });
  const status = () => screen.getByRole('status').textContent;
  const sent = (call = 0) => updateItem.mock.calls[call][0];
  const wait = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));
  /** A save that answers only when `answer` is called. */
  function heldSave() {
    let answer!: () => void;
    updateItem.mockImplementationOnce(() => new Promise<void>((resolve) => (answer = resolve)));
    return () => answer();
  }

  it('shows no note field for a product that takes no note', () => {
    render(<CartItem item={item} />);
    expect(screen.queryByLabelText(/pages\.cart\.note_label/)).toBeNull();
  });

  it("labels the field with the item's name for screen readers and shows the cart's note", () => {
    render(<CartItem item={{ ...noteItem, notes: 'Gift wrap' }} />);
    expect(screen.getByLabelText('pages.cart.note_label (Product)')).toBe(field());
    expect(field().name).toBe('notes');
    expect(field().value).toBe('Gift wrap');
    const described = field().getAttribute('aria-describedby')!.split(' ');
    expect(document.getElementById(described[0])!.textContent).toBe('pages.cart.note_hint');
    expect(document.getElementById(described[1])!.getAttribute('role')).toBe('status');
    // No limit of the theme's own: Salla's docs give none.
    expect(field().maxLength).toBe(-1);
  });

  it('saves a second after the last key, with the whole item form', async () => {
    const { container } = render(<CartItem item={noteItem} />);
    const option = document.createElement('input');
    option.name = 'options[7]';
    option.value = 'Red';
    container.querySelector('form')!.appendChild(option);

    type('Gift');
    await wait(600);
    type('Gift wrap');
    await wait(NOTE_SAVE_DELAY - 1);
    expect(updateItem).not.toHaveBeenCalled();
    await wait(1);

    expect(updateItem).toHaveBeenCalledOnce();
    expect(sent()).toBeInstanceOf(FormData);
    expect(sent().get('id')).toBe('1');
    expect(sent().get('quantity')).toBe('1');
    expect(sent().get('options[7]')).toBe('Red');
    expect(sent().get('notes')).toBe('Gift wrap');
  });

  it('says it is saving, then that the note is saved', async () => {
    const answer = heldSave();
    render(<CartItem item={noteItem} />);
    type('Gift wrap');
    await wait(NOTE_SAVE_DELAY);
    expect(status()).toBe('pages.cart.note_saving');

    await act(async () => answer());
    expect(status()).toBe('pages.cart.note_saved');

    // Typing again: "saved" no longer holds.
    type('Gift wrap, please');
    expect(status()).toBe('');
  });

  it('saves at once when the field is left, and not again for the same text', async () => {
    render(<CartItem item={noteItem} />);
    type('Gift wrap');
    await act(async () => void fireEvent.blur(field()));
    expect(updateItem).toHaveBeenCalledOnce();

    await wait(NOTE_SAVE_DELAY * 2);
    fireEvent.blur(field());
    expect(updateItem).toHaveBeenCalledOnce();
  });

  it('sends nothing for a note left as it was', async () => {
    render(<CartItem item={{ ...noteItem, notes: 'Gift wrap' }} />);
    fireEvent.focus(field());
    fireEvent.blur(field());
    await wait(NOTE_SAVE_DELAY);
    expect(updateItem).not.toHaveBeenCalled();
  });

  it('shows an error with a retry when the save fails, and the retry sends it again', async () => {
    updateItem.mockImplementationOnce(() => Promise.reject(new Error('x')));
    render(<CartItem item={noteItem} />);
    type('Gift wrap');
    await wait(NOTE_SAVE_DELAY);
    expect(status()).toBe('pages.cart.note_error');

    await act(async () => void fireEvent.click(screen.getByText('pages.cart.note_retry')));
    expect(updateItem).toHaveBeenCalledTimes(2);
    expect(sent(1).get('notes')).toBe('Gift wrap');
    expect(status()).toBe('pages.cart.note_saved');
    expect(screen.queryByText('pages.cart.note_retry')).toBeNull();
  });

  it('shows the error when the SDK is not there to save with', async () => {
    (window as { salla?: unknown }).salla = { event };
    render(<CartItem item={noteItem} />);
    type('Gift wrap');
    await wait(NOTE_SAVE_DELAY);
    expect(status()).toBe('pages.cart.note_error');
  });

  it('waits for the options a save needs, and points at the missing one on retry', async () => {
    const { container } = render(<CartItem item={noteItem} />);
    const form = container.querySelector('form')!;
    const option = document.createElement('input');
    option.name = 'options[7]';
    option.required = true;
    form.appendChild(option);

    type('Gift wrap');
    await wait(NOTE_SAVE_DELAY);
    expect(updateItem).not.toHaveBeenCalled();
    expect(status()).toBe('pages.cart.note_needs_options');

    const report = vi.spyOn(form, 'reportValidity');
    fireEvent.click(screen.getByText('pages.cart.note_retry'));
    expect(report).toHaveBeenCalledOnce();
    expect(updateItem).not.toHaveBeenCalled();

    option.value = 'Red';
    await act(async () => void fireEvent.click(screen.getByText('pages.cart.note_retry')));
    expect(updateItem).toHaveBeenCalledOnce();
    expect(sent().get('notes')).toBe('Gift wrap');
  });

  it('has checkout send the note at once and wait for it', async () => {
    const answer = heldSave();
    render(<CartItem item={noteItem} />);
    type('Gift wrap');

    let checkedOut = false;
    let checkout!: Promise<void>;
    act(() => {
      checkout = Promise.resolve(listeners.get('cart::submitting')!()).then(() => {
        checkedOut = true;
      });
    });
    // Sent without waiting for the field's second.
    expect(updateItem).toHaveBeenCalledOnce();
    await act(async () => {});
    expect(checkedOut).toBe(false);

    await act(async () => {
      answer();
      await checkout;
    });
    expect(checkedOut).toBe(true);
  });

  it('stops listening for checkout when the row goes', () => {
    const { unmount } = render(<CartItem item={noteItem} />);
    const listener = listeners.get('cart::submitting');
    expect(listener).toBeTypeOf('function');
    unmount();
    expect(event.off).toHaveBeenCalledWith('cart::submitting', listener);
    expect(listeners.has('cart::submitting')).toBe(false);
  });

  it("takes the cart's note while the field is not in use, never over unsaved text", () => {
    const { rerender } = render(<CartItem item={{ ...noteItem, notes: 'A' }} />);
    rerender(<CartItem item={{ ...noteItem, notes: 'B' }} />);
    expect(field().value).toBe('B');

    type('Typed');
    rerender(<CartItem item={{ ...noteItem, notes: 'C' }} />);
    expect(field().value).toBe('Typed');
  });

  it('goes with a quantity change too, as part of the item form', async () => {
    render(<CartItem item={noteItem} />);
    type('Gift wrap');
    fireEvent.click(screen.getByLabelText('pages.products.quantity +'));
    await wait(400);
    expect(updateItem).toHaveBeenCalledOnce();
    expect(sent().get('quantity')).toBe('2');
    expect(sent().get('notes')).toBe('Gift wrap');
  });

  it('sends nothing more once the row is being removed', async () => {
    const deleteItem = vi.fn(() => new Promise<void>(() => {}));
    (window as { salla?: unknown }).salla = { cart: { updateItem, deleteItem }, event };
    render(<CartItem item={noteItem} onMutated={() => {}} />);
    type('Gift wrap');
    act(() => void removal.options!.onDelete());
    await wait(NOTE_SAVE_DELAY * 2);
    expect(updateItem).not.toHaveBeenCalled();
    expect(field().disabled).toBe(true);
  });
});
