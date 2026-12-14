// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		interface PageState {
			lineColors?: string[];
			previousUrl?: string;
			stackedRidership?: boolean;
			selectorMode?: import('#lib/transit.js').Mode;
			selecting?: boolean;
		}
		// interface Platform {}
	}
}

export {};
