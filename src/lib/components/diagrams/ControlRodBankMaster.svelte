<script lang="ts">
	import ControlRodBank, {
		type ControlRodBankId
	} from './ControlRodBank.svelte';
	import { gameVariables } from '#lib/api/game-api-worker.ts';

	export interface BankValues {
		bank: ControlRodBankId;
		installed?: boolean;
		actual?: string | number;
		ordered?: string | number;
		fuelState?: 'VACIO' | 'EXTERIOR' | 'INTERIOR';
		fissionable?: number;
	}

	export interface Props {
		banks?: readonly BankValues[];
	}

	const bankOrder: readonly ControlRodBankId[] = [9, 2, 3, 8, 1, 4, 7, 6, 5];
	let { banks }: Props = $props();
	let bankValues = $derived(
		new Map(
			(banks ??
				bankOrder.map((bank) => ({
					bank,
					actual: $gameVariables.values[`ROD_BANK_POS_${bank - 1}_ACTUAL`],
					ordered: $gameVariables.values[`ROD_BANK_POS_${bank - 1}_ORDERED`],
					fuelState: $gameVariables.coreBays[bank]?.state,
					fissionable: $gameVariables.coreBays[bank]?.fissionable
				}))).map((values) => [values.bank, values])
		)
	);
</script>

<div class="master" aria-label="Reactor core control rod bank layout">
	{#each bankOrder as bank (bank)}
		<section aria-label={`Control rod bank ${bank}`}>
			<ControlRodBank {...(bankValues.get(bank) ?? { bank })} />
		</section>
	{/each}
</div>

<style>
	.master {
		display: grid;
		width: min(100%, calc(100vh - 9rem));
		aspect-ratio: 1;
		gap: 0;
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}

	section {
		min-width: 0;
		min-height: 0;
		aspect-ratio: 1;
	}
</style>
