import { m } from '#lib/paraglide/messages.js';

type TranslationMap = Readonly<Record<string, () => string>>;

// Add generated message functions here as alarm identifiers are translated.
const alarmSections: TranslationMap = {
	CONDENSER: () => m.alarm_condenser_section()
};
const alarmTitles: TranslationMap = {
	'STG 1 RETURN BLOCK': () => m.alarm_stg_1_return_block_title()
};
const alarmDescriptions: TranslationMap = {
	'CONDENSER - STG 1 RETURN BLOCK': () => m.alarm_stg_1_return_block_description()
};

export function translateAlarmSection(section: string): string {
	return alarmSections[section]?.() ?? m.alarm_section_fallback({ section });
}

export function translateAlarmTitle(alarm: string): string {
	return alarmTitles[alarm]?.() ?? m.alarm_title_fallback({ alarm });
}

export function translateAlarmDescription(fullName: string): string {
	return alarmDescriptions[fullName]?.() ?? m.alarm_description_fallback({ alarm: fullName });
}
