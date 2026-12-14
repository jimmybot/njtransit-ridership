import { defineParams } from '@sveltejs/kit/params';

export const modeSections = { bus: 'bus', rail: 'train', light_rail: 'light-rail' } as const;
export const sections = [...Object.values(modeSections), 'path', 'about'] as const;
export type Section = (typeof sections)[number];

export const params = defineParams({
	section: (value) => sections.find((section) => section === value)
});
