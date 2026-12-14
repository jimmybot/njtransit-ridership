import type { Attachment } from 'svelte/attachments';
import { fullName, type Line } from './transit';

const tooltipDelayMs = 500;
let dismiss: (() => void) | undefined;

export function lineTooltip(line: Line, label: string): Attachment<HTMLElement> | undefined {
	const name = fullName(line);
	if (name === label || name === `Route ${line.code}`) return;
	return tooltip(name);
}

export function tooltip(text: string): Attachment<HTMLElement | SVGSVGElement> {
	return (element) => {
		const events = new AbortController();
		const { signal } = events;
		// The division button already describes its icon. Keep keyboard focus on the button.
		const focusTarget = element instanceof HTMLElement ? element : null;

		function schedule() {
			dismiss?.();
			const open = new AbortController();
			const options = { signal: open.signal };
			const tip = document.createElement('div');

			function position() {
				const rect = element.getBoundingClientRect();
				const gap = 8;
				const left = rect.left + (rect.width - tip.offsetWidth) / 2;
				const below = rect.bottom + gap;
				const top =
					below + tip.offsetHeight <= innerHeight - gap ? below : rect.top - tip.offsetHeight - gap;
				tip.style.left = Math.max(gap, Math.min(left, innerWidth - tip.offsetWidth - gap)) + 'px';
				tip.style.top = Math.max(gap, top) + 'px';
			}

			const timer = window.setTimeout(() => {
				// The picker, chart legend, and table each clip their scrolling contents.
				tip.id = tip.className = 'line-tooltip';
				tip.role = 'tooltip';
				tip.textContent = text;
				(element.closest('dialog') ?? document.body).append(tip);
				focusTarget?.setAttribute('aria-describedby', tip.id);
				position();
				window.addEventListener('scroll', position, { ...options, capture: true });
				window.addEventListener('resize', position, options);
			}, tooltipDelayMs);

			dismiss = () => {
				window.clearTimeout(timer);
				open.abort();
				tip.remove();
				focusTarget?.removeAttribute('aria-describedby');
				dismiss = undefined;
			};
			element.addEventListener('pointerleave', dismiss, options);
			focusTarget?.addEventListener('blur', dismiss, options);
			element.addEventListener('click', dismiss, options);
			window.addEventListener(
				'keydown',
				(e) => {
					if (e.key === 'Escape') dismiss?.();
				},
				options
			);
			signal.addEventListener('abort', dismiss, options);
		}

		element.addEventListener(
			'pointerenter',
			(e) => {
				if (e instanceof PointerEvent && e.pointerType !== 'touch') schedule();
			},
			{ signal }
		);
		focusTarget?.addEventListener(
			'focus',
			() => {
				if (focusTarget.matches(':focus-visible')) schedule();
			},
			{ signal }
		);
		return () => events.abort();
	};
}
