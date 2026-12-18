import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { PartnersStrip } from '../../../app/components/uoctc/home/PartnersStrip';

const logo = (n: number) => ({ image: `https://cdn.test/${n}.png`, name: `شعار ${n}` });

describe('PartnersStrip', () => {
  it('shows nothing until the merchant adds a logo with its name', () => {
    const { container } = render(<PartnersStrip data={{ logos: [{ image: 'x.png' }] }} />);
    expect(container.innerHTML).toBe('');
  });

  it('moves even two logos, repeated to fill the loop, each named once for screen readers', () => {
    const { container } = render(<PartnersStrip data={{ logos: [logo(1), logo(2)] }} />);
    expect(screen.getByRole('heading', { name: 'الشركاء والاعتمادات' })).toBeTruthy();
    const sets = container.querySelectorAll('.uo-partner-set');
    expect(sets).toHaveLength(2);
    expect(sets[0].children).toHaveLength(10);
    expect(sets[0].querySelectorAll('.uo-loop-copy[aria-hidden="true"]')).toHaveLength(8);
    expect(screen.getAllByRole('img').map((img) => img.getAttribute('alt'))).toEqual([
      'شعار 1',
      'شعار 2',
    ]);
    expect(screen.getByRole('button', { name: 'إيقاف الحركة' })).toBeTruthy();
  });

  it('keeps one tab stop per linked logo', () => {
    const { container } = render(
      <PartnersStrip data={{ logos: [{ ...logo(1), url: 'https://example.com/' }] }} />
    );
    const links = Array.from(container.querySelectorAll('a'));
    expect(links).toHaveLength(20);
    expect(links.filter((a) => a.getAttribute('tabindex') !== '-1')).toHaveLength(1);
  });

  it('links a logo only to a web address', () => {
    const { container } = render(
      <PartnersStrip
        data={{
          logos: [
            { ...logo(1), url: 'javascript:alert(1)' },
            { ...logo(2), url: 'https://example.com/' },
          ],
        }}
      />
    );
    const hrefs = Array.from(container.querySelectorAll('a'), (a) => a.getAttribute('href'));
    expect(hrefs.length).toBeGreaterThan(0);
    expect(new Set(hrefs)).toEqual(new Set(['https://example.com/']));
    expect(container.querySelectorAll('span > img[alt="شعار 1"]')).toHaveLength(1);
  });

  it('moves many logos in a loop that the visitor can pause', () => {
    const { container } = render(
      <PartnersStrip data={{ title: 'شركاؤنا', logos: [1, 2, 3, 4].map(logo) }} />
    );
    // The second copy is for the loop only, hidden from screen readers.
    expect(container.querySelectorAll('.uo-partner-set')).toHaveLength(2);
    expect(container.querySelector('.uo-partner-set[aria-hidden="true"]')).toBeTruthy();
    const button = screen.getByRole('button', { name: 'إيقاف الحركة' });
    fireEvent.click(button);
    expect(container.querySelector('.partner-track.uo-paused')).toBeTruthy();
    expect(button.textContent).toBe('تشغيل الحركة');
  });
});
