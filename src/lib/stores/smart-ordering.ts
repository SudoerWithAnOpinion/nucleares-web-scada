import { writable } from 'svelte/store';

const storageKey = 'nucleares:smart-ordering';

export const smartOrdering = writable(false);

export function initializeSmartOrdering() {
	smartOrdering.set(localStorage.getItem(storageKey) === 'true');

	const unsubscribe = smartOrdering.subscribe((enabled) => {
		localStorage.setItem(storageKey, String(enabled));
	});

	function syncFromStorage(event: StorageEvent) {
		if (event.storageArea === localStorage && (event.key === storageKey || event.key === null)) {
			smartOrdering.set(event.newValue === 'true');
		}
	}

	window.addEventListener('storage', syncFromStorage);
	return () => {
		unsubscribe();
		window.removeEventListener('storage', syncFromStorage);
	};
}
