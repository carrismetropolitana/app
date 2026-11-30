/* * */

import { normalizeReferenceId } from '@/utils/alerts';
import { getGoHubUrl, type GoHubResponse } from '@/utils/go-hub';
import { Dates } from '@tmlmobilidade/dates';
import type { HubV1ApiLine, HubV1ApiPattern, HubV1ApiRoute } from '@tmlmobilidade/go-types-hub';
import { type OperationalDateInt } from '@tmlmobilidade/types';
import { createContext, type PropsWithChildren, useCallback, useContext, useMemo, useRef } from 'react';
import useSWR from 'swr';

/* * */

const NETWORK_REFRESH_INTERVAL = 900_000;

interface LinesContextState {
	actions: {
		getLineDataById: (lineId: string) => HubV1ApiLine | undefined
		getPatternDataById: (patternId: string) => Promise<HubV1ApiPattern[] | undefined>
		getPatternVersionById: (patternId: string, version: string) => Promise<HubV1ApiPattern | undefined>
		getRouteDataById: (routeId: string) => HubV1ApiRoute | undefined
		getValidPatternVersionForOperationalDate: (patternId: string, operationalDate?: OperationalDateInt) => Promise<HubV1ApiPattern | undefined>
	}
	data: {
		lines: HubV1ApiLine[]
		routes: HubV1ApiRoute[]
	}
	flags: {
		loading: boolean
	}
}

/* * */

const LinesContext = createContext<LinesContextState | undefined>(undefined);

export const useLinesContext = () => {
	const context = useContext(LinesContext);
	if (!context) {
		throw new Error('useLinesContext must be used within a LinesContextProvider');
	}
	return context;
};

/* * */

export const LinesContextProvider = ({ children }: PropsWithChildren) => {
	//

	//
	// A. Setup variables

	const patternsCache = useRef(new Map<string, { requestedAt: number, request: Promise<HubV1ApiPattern[] | undefined> }>());

	//
	// B. Fetch data

	const { data: linesResponse, isLoading: allLinesLoading } = useSWR<GoHubResponse<HubV1ApiLine[]>, Error>(getGoHubUrl('network', 'lines'), { refreshInterval: NETWORK_REFRESH_INTERVAL });
	const { data: routesResponse, isLoading: allRoutesLoading } = useSWR<GoHubResponse<HubV1ApiRoute[]>, Error>(getGoHubUrl('network', 'routes'), { refreshInterval: NETWORK_REFRESH_INTERVAL });

	const linesData = useMemo(() => linesResponse?.data.map(line => ({
		...line,
		_id: normalizeReferenceId(line._id),
		short_name: normalizeReferenceId(line.short_name),
	})) ?? [], [linesResponse]);
	const routesData = useMemo(() => routesResponse?.data.map(route => ({
		...route,
		line_id: normalizeReferenceId(route.line_id),
	})) ?? [], [routesResponse]);
	const patternIdsByLegacyId = useMemo(() => new Map(linesData.flatMap(line => line.pattern_ids.map(id => [normalizeReferenceId(id), id]))), [linesData]);

	//
	// C. Handle actions

	const getLineDataById = useCallback((lineId: string) => {
		return linesData.find(line => line._id === normalizeReferenceId(lineId));
	}, [linesData]);

	const getRouteDataById = useCallback((routeId: string) => {
		return routesData.find(route => route._id === routeId);
	}, [routesData]);

	const getPatternDataById = useCallback((patternId: string): Promise<HubV1ApiPattern[] | undefined> => {
		const id = patternIdsByLegacyId.get(patternId) ?? patternId;
		const cachedRequest = patternsCache.current.get(id);
		const requestedAt = Date.now();
		if (cachedRequest && requestedAt - cachedRequest.requestedAt < NETWORK_REFRESH_INTERVAL) return cachedRequest.request;

		const request = (async () => {
			try {
				const response = await fetch(getGoHubUrl('network', 'patterns', id));
				if (response.ok) {
					const { data }: GoHubResponse<HubV1ApiPattern[]> = await response.json();
					if (Array.isArray(data) && data.length) return data;
				}
			} catch (error) {
				console.error('Failed to fetch GO pattern', id, error);
			}
			if (patternsCache.current.get(id)?.requestedAt === requestedAt) patternsCache.current.delete(id);
		})();
		patternsCache.current.set(id, { requestedAt, request });
		return request;
	}, [patternIdsByLegacyId]);

	const getPatternVersionById = useCallback(async (patternId: string, version: string): Promise<HubV1ApiPattern | undefined> => {
		// Get pattern data
		const patternData = await getPatternDataById(patternId);
		if (!patternData) return;
		// Check if version exists
		const versionData = patternData.find(p => p.version_id === version);
		if (versionData) return versionData;
		// Return pattern version data
		return versionData;
	}, [getPatternDataById]);

	const getValidPatternVersionForOperationalDate = useCallback(async (patternId: string, operationalDate?: OperationalDateInt): Promise<HubV1ApiPattern | undefined> => {
		const selectedDate = operationalDate ? operationalDate : Dates.now('Europe/Lisbon').operational_date_int;
		// Get pattern data
		const patternData = await getPatternDataById(patternId);
		if (!patternData?.length) return;
		let closestDateSoFar: OperationalDateInt | null = null;
		let patternGroupWithClosestDate: null | HubV1ApiPattern = null;
		for (const patternGroup of patternData) {
			// Find the closest valid date
			const closestDate = patternGroup.valid_on.reduce<OperationalDateInt | null>((acc, curr) => {
				const currentDate = curr;
				if (selectedDate <= currentDate && (acc === null || currentDate < acc)) return currentDate;
				return acc;
			}, null);
			if (closestDate !== null && (closestDateSoFar === null || closestDate <= closestDateSoFar)) {
				patternGroupWithClosestDate = patternGroup;
				closestDateSoFar = closestDate;
			}
		}
		// If the closest date is valid, add the pattern group to the list
		return patternGroupWithClosestDate ?? undefined;
	}, [getPatternDataById]);

	//
	// D. Define context value

	const contextValue: LinesContextState = useMemo(() => ({
		actions: {
			getLineDataById,
			getPatternDataById,
			getPatternVersionById,
			getRouteDataById,
			getValidPatternVersionForOperationalDate,
		},
		data: {
			lines: linesData,
			routes: routesData,
		},
		flags: {
			loading: allLinesLoading || allRoutesLoading,
		},
	}), [getLineDataById, getPatternDataById, getPatternVersionById, getRouteDataById, getValidPatternVersionForOperationalDate, linesData, routesData, allLinesLoading, allRoutesLoading]);

	//
	// E. Render components

	return (
		<LinesContext.Provider value={contextValue}>
			{children}
		</LinesContext.Provider>
	);

	//
};
