/* * */

import { Timetable } from '@/components/lines/timetable/Timetable';
import { useLineDetailContext } from '@/contexts/LineDetail.context';
import { useOperationalDateContext } from '@/contexts/OperationalDate.context';
import createTimetable from '@/utils/createTimetable';
import { OPERATIONAL_DATE_FORMAT } from '@tmlmobilidade/types';
import { DateTime } from 'luxon';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { styles } from './styles';

/* * */

export function WaypointTimetable() {
	//

	const { t } = useTranslation();
	const lineDetailContext = useLineDetailContext();
	const operationalDateContext = useOperationalDateContext();
	const timeTableStyles = styles();
	const showVariantsOnTimetable = true;

	const timetableData = useMemo(() => {
		const activePatternGroup = lineDetailContext.data.selected_pattern;
		const secondaryPatternGroups = lineDetailContext.data.available_patterns?.filter(patternGroup => patternGroup.version_id !== activePatternGroup?.version_id) || [];
		const mentionedRoutes = lineDetailContext.data.available_routes;
		const selectedStopId = lineDetailContext.data.selected_waypoint?.stop_id;
		const selectedStopSequence = lineDetailContext.data.selected_waypoint?.stop_sequence;
		const selectedOperationalDate = operationalDateContext.data.selected_date?.operational_date_int;
		if (!activePatternGroup || !mentionedRoutes || !selectedStopId || selectedStopSequence === undefined || !selectedOperationalDate) {
			return null;
		}
		if (!activePatternGroup.valid_on.some(date => date === selectedOperationalDate)) {
			return activePatternGroup.valid_on.reduce<number | undefined>((acc, curr) => {
				if (selectedOperationalDate <= curr && (acc === undefined || curr < acc)) return curr;
				return acc;
			}, undefined);
		}
		if (showVariantsOnTimetable) {
			return createTimetable(activePatternGroup, secondaryPatternGroups, mentionedRoutes, selectedStopId, selectedStopSequence, selectedOperationalDate);
		} else {
			return createTimetable(activePatternGroup, [], [], selectedStopId, selectedStopSequence, selectedOperationalDate);
		}
	}, [lineDetailContext.data.selected_pattern, lineDetailContext.data.available_patterns, lineDetailContext.data.available_routes, lineDetailContext.data.selected_waypoint?.stop_id, lineDetailContext.data.selected_waypoint?.stop_sequence, operationalDateContext.data.selected_date?.operational_date_int, showVariantsOnTimetable]);

	const handleNextDateClick = (date: string) => {
		operationalDateContext.actions.updateSelectedDateFromFormat(date, OPERATIONAL_DATE_FORMAT);
	};

	if (!timetableData || typeof timetableData === 'number') {
		const nextDate = timetableData && DateTime.fromFormat(String(timetableData), OPERATIONAL_DATE_FORMAT).toJSDate();
		return (
			<View style={timeTableStyles.container}>
				<Text style={timeTableStyles.noData}>{t($ => $.lines.WaypointTimetable.no_data)}</Text>
				{nextDate && (
					<Pressable onPress={() => handleNextDateClick(String(timetableData))} style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}>
						<Text style={timeTableStyles.nextDate}>{t($ => $.lines.WaypointTimetable.next_date, {
							value: nextDate,
						})}
						</Text>
					</Pressable>
				)}
			</View>
		);
	}

	return (
		<View style={timeTableStyles.container}>
			<Text style={timeTableStyles.title}>{t($ => $.lines.WaypointTimetable.title)}</Text>
			<Timetable timetableData={timetableData} />
		</View>
	);

	//
}
