import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';

export type MenuItem = { label: string; run: () => void } | 'divider';

/** A menu that opens under the button it belongs to and closes on choice, Escape or a click away. */
export function Menu(props: { anchor: HTMLElement; items: MenuItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { anchor, onClose } = props;

  useLayoutEffect(() => {
    const menu = ref.current!;
    const at = anchor.getBoundingClientRect();
    const fit = (value: number, max: number) => Math.max(8, Math.min(value, max - 8));
    menu.style.left = `${fit(at.right - menu.offsetWidth, innerWidth - menu.offsetWidth)}px`;
    menu.style.top = `${fit(at.bottom, innerHeight - menu.offsetHeight)}px`;
    menu.querySelector('button')?.focus();
  }, [anchor]);

  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node) && !anchor.contains(e.target as Node)) onClose();
    };
    document.addEventListener('pointerdown', away);
    window.addEventListener('resize', onClose);
    return () => {
      document.removeEventListener('pointerdown', away);
      window.removeEventListener('resize', onClose);
    };
  }, [anchor, onClose]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      onClose();
      anchor.focus();
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const buttons = [...ref.current!.querySelectorAll('button')];
    const step = e.key === 'ArrowDown' ? 1 : -1;
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement) + step;
    buttons[(index + buttons.length) % buttons.length].focus();
  };

  return createPortal(
    <div className="menu" role="menu" ref={ref} onKeyDown={onKeyDown}>
      {props.items.map((item, i) =>
        item === 'divider' ? (
          <hr key={i} />
        ) : (
          <button
            key={i}
            role="menuitem"
            onClick={() => {
              onClose();
              item.run();
            }}
          >
            {item.label}
          </button>
        ),
      )}
    </div>,
    document.body,
  );
}
