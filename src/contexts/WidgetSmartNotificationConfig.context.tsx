/* * */

import { useAccountContext } from '@/contexts/Account.context';
import { useLinesContext } from '@/contexts/Lines.context';
import { useOperationalDateContext } from '@/contexts/OperationalDate.context';
import { useStopsContext } from '@/contexts/Stops.context';
import { generateRandomString } from '@/core-replica';
import { WidgetSchema, WidgetSmartNotification } from '@/schemas/widgets';
import type { HubV1ApiLine, HubV1ApiPattern, HubV1ApiPatternWaypoint } from '@tmlmobilidade/go-types-hub';
import { createContext, type PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';

/* * */

interface WidgetSmartNotificationConfigContextState {
	actions: {
		deleteWidget: () => void
		saveWidget: () => void
		selectDistance: (distance: number) => void
		selectEndTime: (timeInSeconds: number) => void
		selectLabel: (label: string) => void
		selectLineId: (lineId: string) => void
		selectPatternId: (patternId: string) => void
		selectStartTime: (timeInSeconds: number) => void
		selectWaypoint: (waypoint: HubV1ApiPatternWaypoint) => void
		selectWeekday: (weekday: WidgetSmartNotification['properties']['weekdays'][number]) => void
	}
	data: {
		available_patterns: HubV1ApiPattern[]
		available_waypoints: HubV1ApiPatternWaypoint[]
		selected_distance: number
		selected_end_time: number
		selected_label: string
		selected_line: HubV1ApiLine | undefined
		selected_line_id: string | undefined
		selected_pattern_id: string | undefined
		selected_start_time: number
		selected_waypoint: undefined | HubV1ApiPatternWaypoint
		selected_weekdays: WidgetSmartNotification['properties']['weekdays'][number][]
	}
	flags: {
		can_save: boolean
		loading: boolean
	}
}

/* * */

const WidgetSmartNotificationConfigContext = createContext<undefined | WidgetSmartNotificationConfigContextState>(undefined);

export function useWidgetSmartNotificationConfigContext() {
	const context = useContext(WidgetSmartNotificationConfigContext);
	if (!context) {
		throw new Error('useWidgetSmartNotificationConfigContext must be used within a WidgetSmartNotificationConfigContextProvider');
	}
	return context;
}

/* * */

export const WidgetSmartNotificationConfigContextProvider = ({ children, widgetId }: PropsWithChildren<{ widgetId?: string }>) => {
	//

	//
	// A. Setup variables

	const linesContext = useLinesContext();
	const getPattern = linesContext.actions.getValidPatternVersionForOperationalDate;
	const { actions: { getStopById } } = useStopsContext();
	const accountContext = useAccountContext();
	const operationalDateContext = useOperationalDateContext();

	const [selectedLineId, setSelectedLineId] = useState<string | undefined>();
	const [selectedPatternId, setSelectedPatternId] = useState<string | undefined>();
	const [selectedWaypoint, setSelectedWaypoint] = useState<undefined | HubV1ApiPatternWaypoint>();
	const [selectedDistance, setSelectedDistance] = useState<number>(500);
	const [selectedWeekdays, setSelectedWeekdays] = useState<WidgetSmartNotification['properties']['weekdays'][number][]>([]);
	const [selectedStartTime, setSelectedStartTime] = useState<number>(0);
	const [selectedEndTime, setSelectedEndTime] = useState<number>(86399);
	const [selectedLabel, setSelectedLabel] = useState<string>('');

	const [availablePatternsData, setAvailablePatternsData] = useState<HubV1ApiPattern[]>([]);

	//
	// B. Transform data

	const selectedLineData = useMemo(() => {
		if (!selectedLineId) return undefined;
		return linesContext.actions.getLineDataById(selectedLineId);
	}, [linesContext.actions.getLineDataById, selectedLineId]);

	useEffect(() => {
		(async () => {
			if (!selectedLineData) return;
			const fetchResult: HubV1ApiPattern[] = [];
			for (const patternId of selectedLineData.pattern_ids) {
				const validPatternData = await linesContext.actions.getValidPatternVersionForOperationalDate(patternId, operationalDateContext.data.today.operational_date_int);
				if (validPatternData) fetchResult.push(validPatternData);
			}
			setAvailablePatternsData(fetchResult);
		})();
	}, [selectedLineId, selectedLineData]);

	const availableWaypointsData = useMemo(() => {
		if (!selectedPatternId) return [];
		const selectedPattern = availablePatternsData.find(item => item._id === selectedPatternId);
		if (!selectedPattern) return [];
		return selectedPattern.path;
	}, [availablePatternsData, selectedPatternId]);

	const canSave = useMemo(() => {
		if (!selectedLineId) return false;
		if (!selectedPatternId) return false;
		if (!selectedWaypoint) return false;
		if (!selectedDistance || selectedDistance < 500) return false;
		if (selectedWeekdays.length === 0) return false;
		if (selectedStartTime < 0 || selectedStartTime > 86399) return false;
		if (selectedEndTime < 0 || selectedEndTime > 86399) return false;
		if (selectedStartTime >= selectedEndTime) return false;
		// All good, we can save
		return true;
	}, [
		selectedDistance,
		selectedEndTime,
		selectedLineId,
		selectedPatternId,
		selectedStartTime,
		selectedWaypoint,
		selectedWeekdays,
	]);

	//
	// C. Handle actions

	const existingWidget = accountContext.data.account?.widgets.find(widget => widget._id === widgetId);
	const savedStopId = existingWidget?.type === 'smart_notification' ? existingWidget.properties.stop_id : undefined;
	const canonicalStopId = savedStopId ? getStopById(savedStopId)?._id ?? savedStopId : undefined;

	useEffect(() => {
		if (existingWidget?.type !== 'smart_notification') return;
		let cancelled = false;
		void getPattern(existingWidget.properties.pattern_id).then((pattern) => {
			if (cancelled || !pattern) return;
			setSelectedLineId(pattern.line_id);
			setSelectedPatternId(pattern._id);
			setSelectedStartTime(existingWidget.properties.start_time);
			setSelectedEndTime(existingWidget.properties.end_time);
			setSelectedDistance(existingWidget.properties.distance);
			setSelectedWeekdays(existingWidget.properties.weekdays);
			setSelectedLabel(existingWidget.settings.label || '');
			setSelectedWaypoint(pattern.path.find(waypoint => waypoint.stop_id === canonicalStopId));
		});
		return () => {
			cancelled = true;
		};
	}, [canonicalStopId, existingWidget, getPattern]);

	const selectLineId = (lineId: string) => {
		setSelectedLineId(lineId);
		setSelectedPatternId(undefined);
		setSelectedWaypoint(undefined);
		setAvailablePatternsData([]);
	};

	const selectPatternId = (patternId: string) => {
		setSelectedPatternId(patternId);
		setSelectedWaypoint(undefined);
	};

	const selectWaypoint = (waypoint: HubV1ApiPatternWaypoint) => {
		setSelectedWaypoint(waypoint);
	};

	const selectDistance = (distance: number) => {
		setSelectedDistance(distance);
	};

	const selectWeekday = (weekday: WidgetSmartNotification['properties']['weekdays'][number]) => {
		if (selectedWeekdays.includes(weekday)) {
			setSelectedWeekdays(selectedWeekdays.filter(item => item !== weekday));
		}
		else {
			setSelectedWeekdays([...selectedWeekdays, weekday]);
		}
	};

	const selectStartTime = (timeInSeconds: number) => {
		setSelectedStartTime(timeInSeconds);
	};

	const selectEndTime = (timeInSeconds: number) => {
		setSelectedEndTime(timeInSeconds);
	};

	const selectLabel = (label: string) => {
		setSelectedLabel(label.trim());
	};

	const saveWidget = () => {
		// Skip if account data is not available
		if (!accountContext.data.account) return;
		// Skip if we don't have the required data
		if (!canSave) return;
		if (!selectedLineId) return;
		if (!selectedPatternId) return;
		if (!selectedWaypoint) return;
		// Create the widget object
		const widgetObject = WidgetSchema.parse({
			_id: widgetId ?? generateRandomString(),
			properties: {
				distance: selectedDistance,
				end_time: selectedEndTime,
				line_id: selectedLineId,
				pattern_id: selectedPatternId,
				start_time: selectedStartTime,
				stop_id: selectedWaypoint.stop_id,
				stop_sequence: selectedWaypoint.stop_sequence,
				weekdays: selectedWeekdays,
			},
			settings: {
				label: selectedLabel || null,
			},
			type: 'smart_notification',
		});
		// Get a copy of existing widgets and filter out the widget to be updated
		const existingWidgets = [...accountContext.data.account.widgets].filter(item => item._id !== widgetObject._id);
		// Append new data to the existing widgets array.
		accountContext.actions.update('widgets', [...existingWidgets, widgetObject]);
	};

	const deleteWidget = () => {
		// Skip if account data is not available
		if (!accountContext.data.account) return;
		// Skip if we don't have a widget ID
		if (!widgetId) return;
		// Get a copy of existing widgets
		const existingWidgets = [...accountContext.data.account.widgets];
		// Filter out the widget to be deleted
		const updatedWidgets = existingWidgets.filter(widget => widget._id !== widgetId);
		// Update account data
		accountContext.actions.update('widgets', updatedWidgets);
	};

	//
	// D. Define context value

	const contextValue: WidgetSmartNotificationConfigContextState = useMemo(() => ({
		actions: {
			deleteWidget,
			saveWidget,
			selectDistance,
			selectEndTime,
			selectLabel,
			selectLineId,
			selectPatternId,
			selectStartTime,
			selectWaypoint,
			selectWeekday,
		},
		data: {
			available_patterns: availablePatternsData,
			available_waypoints: availableWaypointsData,
			selected_distance: selectedDistance,
			selected_end_time: selectedEndTime,
			selected_label: selectedLabel,
			selected_line: selectedLineData,
			selected_line_id: selectedLineId,
			selected_pattern_id: selectedPatternId,
			selected_start_time: selectedStartTime,
			selected_waypoint: selectedWaypoint,
			selected_weekdays: selectedWeekdays,
		},
		flags: {
			can_save: canSave,
			loading: false,
		},
	}), [
		availablePatternsData,
		selectedDistance,
		selectedLineId,
		selectedLineData,
		selectedLabel,
		selectedEndTime,
		selectedStartTime,
		availableWaypointsData,
		selectedWeekdays,
		selectedWaypoint,
		selectedPatternId,
		canSave,
	]);

	//
	// E. Render components

	return (
		<WidgetSmartNotificationConfigContext.Provider value={contextValue}>
			{children}
		</WidgetSmartNotificationConfigContext.Provider>
	);

	//
};
