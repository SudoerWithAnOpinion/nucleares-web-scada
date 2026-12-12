export type GameRawValue = string | number | boolean | null;

export type GameVariableValues = Record<string, string>;

export interface GameVariableSnapshot {
	values: GameVariableValues;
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
