declare module '*njtransit.sqlite' {
	const lines: import('#lib/transit.js').Line[];
	export default lines;
}
