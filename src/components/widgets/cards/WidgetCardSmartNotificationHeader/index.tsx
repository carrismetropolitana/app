/* * */

import type { HubV1ApiPattern } from '@tmlmobilidade/go-types-hub';

import { LineBadge } from '@/components/lines/LineBadge';
import { useLinesContext } from '@/contexts/Lines.context';
import { WidgetSmartNotification } from '@/schemas/widgets';
import { IconBellRinging } from '@tabler/icons-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useStyles } from './styles';

/* * */

interface WidgetCardSmartNotificationHeaderProps {
	label?: null | string
	patternId: string
	selectedEndTime: number
	selectedStartTime: number
	selectedWeekdays: WidgetSmartNotification['properties']['weekdays'][number][]
}

/* * */

export function WidgetCardSmartNotificationHeader({ label, patternId, selectedEndTime, selectedStartTime, selectedWeekdays }: WidgetCardSmartNotificationHeaderProps) {
	//

	//
	// A. Setup variables

	const styles = useStyles();

	const { actions: { getValidPatternVersionForOperationalDate } } = useLinesContext();

	const { t } = useTranslation();

	const [patternData, setPatternData] = useState<HubV1ApiPattern | undefined>();

	//
	// B. Transform data

	useEffect(() => {
		let cancelled = false;
		void getValidPatternVersionForOperationalDate(patternId).then((data) => {
			if (!cancelled) setPatternData(data);
		});
		return () => {
			cancelled = true;
		};
	}, [getValidPatternVersionForOperationalDate, patternId]);

	const startTimeDisplay = useMemo(() => {
		// Convert seconds (0-86399) to HH:MM format
		if (!selectedStartTime && selectedStartTime !== 0) return;
		const hours = Math.floor(selectedStartTime / 3600);
		const minutes = Math.floor((selectedStartTime % 3600) / 60);
		return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
	}, [selectedStartTime]);

	const endTimeDisplay = useMemo(() => {
		// Convert seconds (0-86399) to HH:MM format
		if (!selectedEndTime && selectedEndTime !== 0) return;
		const hours = Math.floor(selectedEndTime / 3600);
		const minutes = Math.floor((selectedEndTime % 3600) / 60);
		return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
	}, [selectedEndTime]);

	const weekdaysDisplay = useMemo(() => {
		// If no days are selected
		if (selectedWeekdays.length === 0) return;
		// Weekdays order to compare with
		const weekdaysOrder = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
		// Map the selected weekdays to their respective indexes
		const selectedWeekdaysIndexes = selectedWeekdays
			.map(day => weekdaysOrder.indexOf(day))
			.sort((a, b) => a - b);
		// Check if all days are selected
		if (selectedWeekdaysIndexes.length === 7) return t($ => $.widgets.WidgetCardSmartNotificationHeader.weekdays.everyday);
		// Check if only weekends are selected
		if (selectedWeekdaysIndexes.length === 2 && selectedWeekdaysIndexes.includes(5) && selectedWeekdaysIndexes.includes(6)) return t($ => $.widgets.WidgetCardSmartNotificationHeader.weekdays.weekend);
		// Check if only weekdays are selected
		if (selectedWeekdaysIndexes.length === 5 && !selectedWeekdaysIndexes.includes(5) && !selectedWeekdaysIndexes.includes(6)) return t($ => $.widgets.WidgetCardSmartNotificationHeader.weekdays.business_day);
		// Use the abbreviated format if 3 or more days are selected
		if (selectedWeekdaysIndexes.length > 3) return selectedWeekdaysIndexes.map(index => t($ => $.widgets.WidgetCardSmartNotificationHeader.weekdays_short[weekdaysOrder[index] as keyof typeof $.widgets.WidgetCardSmartNotificationHeader.weekdays_short])).join(', ');
		// Use the full name format if less than 3 days are selected
		return selectedWeekdaysIndexes.map(index => t($ => $.widgets.WidgetCardSmartNotificationHeader.weekdays[weekdaysOrder[index] as keyof typeof $.widgets.WidgetCardSmartNotificationHeader.weekdays])).join(', ');
	}, [selectedWeekdays, t]);

	//
	// C. Render components

	return (
		<View style={styles.container}>
			<IconBellRinging color="#0C807E" size={30} />
			<View style={styles.column}>
				<View style={styles.row}>
					{label && <Text style={styles.label}>{label}</Text>}
					<LineBadge lineId={patternData?.line_id} size="sm" />
				</View>
				<Text style={styles.text}>{t($ => $.widgets.WidgetCardSmartNotificationHeader.title, {
					end_time: endTimeDisplay,
					start_time: startTimeDisplay,
					weekdays: weekdaysDisplay,
				})}
				</Text>
			</View>
		</View>
	);

	//
}
