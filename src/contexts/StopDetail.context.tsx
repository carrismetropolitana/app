/* * */

import type { HubV1ApiAlert, HubV1ApiPattern, HubV1ApiStop } from '@tmlmobilidade/go-types-hub';

import { useAlertsContext } from '@/contexts/Alerts.context';
import { useLinesContext } from '@/contexts/Lines.context';
import { useStopsContext } from '@/contexts/Stops.context';
import { normalizeReferenceId } from '@/utils/alerts';
import { createContext, PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';

/* * */

interface StopDetailContextState {
	data: {
		active_alerts: HubV1ApiAlert[]
		available_patterns: HubV1ApiPattern[]
		selected_stop: HubV1ApiStop | undefined
		selected_stop_id: string | undefined
	}
	flags: {
		loading: boolean
	}
}

/* * */

const StopDetailContext = createContext<StopDetailContextState | undefined>(undefined);

export function useStopDetailContext() {
	const context = useContext(StopDetailContext);
	if (!context) {
		throw new Error('useStopDetailContext must be used within a StopDetailContextProvider');
	}
	return context;
}

/* * */

export const StopDetailContextProvider = ({ children, stopId }: PropsWithChildren<{ stopId: string }>) => {
	//

	//
	// A. Setup variables

	const stopsContext = useStopsContext();
	const linesContext = useLinesContext();
	const alertsContext = useAlertsContext();

	const { getValidPatternVersionForOperationalDate } = linesContext.actions;
	const [loadedPatterns, setLoadedPatterns] = useState<{ patterns: HubV1ApiPattern[], stop: HubV1ApiStop }>();

	//
	// B. Transform data

	const selectedStopData = useMemo(() => {
		if (!stopId) return;
		return stopsContext.actions.getStopById(stopId);
	}, [stopId, stopsContext.actions]);

	useEffect(() => {
		if (!selectedStopData?.pattern_ids.length) return;
		let cancelled = false;
		const promises = selectedStopData.pattern_ids.map(patternId => getValidPatternVersionForOperationalDate(patternId));
		Promise.allSettled(promises).then((results) => {
			if (cancelled) return;
			const patterns = results.flatMap(result => result.status === 'fulfilled' && result.value ? [result.value] : []);
			setLoadedPatterns({ patterns, stop: selectedStopData });
		});
		return () => {
			cancelled = true;
		};
	}, [getValidPatternVersionForOperationalDate, selectedStopData]);

	const availablePatternsData = loadedPatterns && loadedPatterns.stop === selectedStopData ? loadedPatterns.patterns : undefined;
	const isLoading = stopsContext.flags.loading || (!!selectedStopData?.pattern_ids.length && !availablePatternsData);

	const activeAlertsData = useMemo(() => {
		if (!selectedStopData) return [];

		const stopIds = new Set([selectedStopData._id, ...selectedStopData.legacy_ids]);
		const normalizedLineIds = new Set(selectedStopData.line_ids.map(normalizeReferenceId));

		return alertsContext.data.alerts.filter((alert) => {
			const hasMatchingReference = alert.references.some((reference) => {
				if (alert.reference_type === 'stops') return stopIds.has(normalizeReferenceId(reference.parent_id));
				if (alert.reference_type !== 'lines') return false;

				const hasMatchingLine = normalizedLineIds.has(normalizeReferenceId(reference.parent_id));
				const hasMatchingStop = reference.child_ids.some(childId => stopIds.has(normalizeReferenceId(childId)));
				return hasMatchingLine || hasMatchingStop;
			});
			const isActive = !alert.active_period_end_date || alert.active_period_end_date >= Date.now();
			return hasMatchingReference && isActive;
		});
	}, [alertsContext.data.alerts, selectedStopData]);

	//
	// C. Define context value

	const contextValue: StopDetailContextState = useMemo(() => ({
		data: {
			active_alerts: activeAlertsData,
			available_patterns: availablePatternsData ?? [],
			selected_stop: selectedStopData,
			selected_stop_id: selectedStopData?._id ?? stopId,
		},
		flags: {
			loading: isLoading,
		},
	}), [
		isLoading,
		selectedStopData,
		availablePatternsData,
		activeAlertsData,
		stopId,
	]);

	//
	// D. Render components

	return (
		<StopDetailContext.Provider value={contextValue}>
			{children}
		</StopDetailContext.Provider>
	);

	//
};
