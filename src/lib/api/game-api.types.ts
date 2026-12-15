export type GameRawValue = string | number | boolean | null;

export type GameVariableValues = Record<string, string>;

export interface ResistorBankInventoryItem {
	slot: number;
	classLetter: string;
	capacityKw: number;
}

export interface TransformerInventoryItem {
	slot: number;
	classLetter: string;
	capacityKw: number;
}

export interface FacilityInventory {
	resistorBanks: ResistorBankInventoryItem[];
	transformers: TransformerInventoryItem[];
	chargingPumpInstalled: boolean;
}

export interface ResistorBankTelemetry {
	slot: number;
	isInstalled: boolean;
	temperature: number;
}

export interface GameVariableSnapshot {
	values: GameVariableValues;
	inventory: FacilityInventory;
	resistorBanks: ResistorBankTelemetry[];
	coreBays: Record<
		number,
		{
			hatchOpen?: boolean;
			state?: 'VACIO' | 'EXTERIOR' | 'INTERIOR';
			fissionable?: number;
			temperature?: number;
		}
	>;
	error: string | null;
	updatedAt: number | null;
}

export type GameBatchResponse =
	| Record<string, GameRawValue>
	| {
			variables?: Record<string, GameRawValue>;
			values?: Record<string, GameRawValue>;
			data?: Record<string, GameRawValue>;
	  };

export interface VariableUpdate {
	variable: string;
	update: (rawValue: string) => void;
}
