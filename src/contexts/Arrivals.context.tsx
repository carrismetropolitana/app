/* * */

import { Dates } from '@/core-replica';
import { useLinesContext } from '@/contexts/Lines.context';
import { useOperationalDateContext } from '@/contexts/OperationalDate.context';
import { useStopsContext } from '@/contexts/Stops.context';
import { useStopEtas } from '@/hooks/useStopEtas';
import { type Arrival } from '@/schemas/realtime-arrival';
import { getPatternArrivals } from '@/utils/pattern-arrivals';
import type { HubV1ApiPattern } from '@tmlmobilidade/go-types-hub';
import { createContext, type PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';

/* * */

interface ArrivalsContextProviderProps {
	limit?: number
	patternIds?: string[]
	stopId: string
}

/* * */

interface ArrivalsContextState {
	data: {
		arrivals: Arrival[]
		stop_id: string
	}
	flags: {
		loading: boolean
	}
}

/* * */

const ArrivalsContext = createContext<ArrivalsContextState | undefined>(undefined);

export function useArrivalsContext() {
	const context = useContext(ArrivalsContext);
	if (!context) {
		throw new Error('useArrivalsContext must be used within a ArrivalsContextProvider');
	}
	return context;
}

/* * */

export const ArrivalsContextProvider = ({ children, limit, patternIds, stopId }: PropsWithChildren<ArrivalsContextProviderProps>) => {
	//

	//
	// A. Setup variables

	const { actions: { getValidPatternVersionForOperationalDate } } = useLinesContext();
	const stopsContext = useStopsContext();
	const canonicalStopId = stopsContext.actions.getStopById(stopId)?._id ?? stopId;
	const operationalDateContext = useOperationalDateContext();
	const selectedOperationalDate = operationalDateContext.data.selected_date?.operational_date;
	const selectedOperationalDateInt = operationalDateContext.data.selected_date?.operational_date_int;

	const patternIdsKey = patternIds?.join('|');

	const [patternsData, setPatternsData] = useState<HubV1ApiPattern[]>([]);
	const [patternsLoading, setPatternsLoading] = useState(false);

	//
	// B. Fetch data

	const { data: etaResponse, isLoading: etaLoading } = useStopEtas(operationalDateContext.flags.today && !stopsContext.flags.loading ? canonicalStopId : undefined);

	useEffect(() => {
		const requestedPatternIds = patternIdsKey?.split('|') ?? [];
		if (!requestedPatternIds.length || !selectedOperationalDateInt) {
			setPatternsData([]);
			setPatternsLoading(false);
			return;
		}

		let cancelled = false;
		setPatternsLoading(true);
		void Promise.all(requestedPatternIds.map(patternId => getValidPatternVersionForOperationalDate(patternId, selectedOperationalDateInt)))
			.then((patterns) => {
				if (cancelled) return;
				setPatternsData(patterns.filter((pattern): pattern is HubV1ApiPattern => !!pattern));
			})
			.catch(() => {
				if (!cancelled) setPatternsData([]);
			})
			.finally(() => {
				if (!cancelled) setPatternsLoading(false);
			});

		return () => {
			cancelled = true;
		};
	}, [getValidPatternVersionForOperationalDate, patternIdsKey, selectedOperationalDateInt]);

	//
	// C. Transform data

	const scheduledArrivalsData = useMemo<Arrival[]>(() => {
		if (!selectedOperationalDate) return [];
		return patternsData.flatMap(pattern => getPatternArrivals(pattern, canonicalStopId, selectedOperationalDate, etaResponse?.data));
	}, [canonicalStopId, etaResponse, patternsData, selectedOperationalDate]);

	const futureArrivalsData = useMemo(() => {
		const nowInUnixSeconds = Dates.now('Europe/Lisbon').unix_timestamp / 1000;
		return scheduledArrivalsData.filter((arrival) => {
			if (arrival.observed_arrival_unix) return false;
			const arrivalTime = arrival.estimated_arrival_unix ?? arrival.scheduled_arrival_unix;
			return arrivalTime >= nowInUnixSeconds;
		});
	}, [scheduledArrivalsData]);

	const sortedArrivalsData = useMemo(() => {
		return [...futureArrivalsData]
			.sort((a, b) => {
				const aArrival = a.estimated_arrival_unix ?? a.scheduled_arrival_unix;
				const bArrival = b.estimated_arrival_unix ?? b.scheduled_arrival_unix;
				return aArrival - bArrival;
			})
			.slice(0, limit || futureArrivalsData.length);
	}, [futureArrivalsData, limit]);

	//
	// D. Context value

	const contextValue: ArrivalsContextState = useMemo(() => ({
		data: {
			arrivals: sortedArrivalsData,
			stop_id: canonicalStopId,
		},
		flags: {
			loading: patternsLoading || etaLoading || stopsContext.flags.loading,
		},
	}), [
		etaLoading,
		patternsLoading,
		sortedArrivalsData,
		canonicalStopId,
		stopsContext.flags.loading,
	]);

	//
	// E. Render components

	return (
		<ArrivalsContext.Provider value={contextValue}>
			{children}
		</ArrivalsContext.Provider>
	);

	//
};
