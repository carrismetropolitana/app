/* * */

import { type MapOverlayStopsGeoJsonProperties, transformStopDataIntoGeoJsonFeature } from '@/components/map/overlays/MapOverlayStops';
import { getBaseGeoJsonFeatureCollection } from '@/core-replica';
import { normalizeReferenceId } from '@/utils/alerts';
import { formatStopLocation } from '@/utils/formatStopLocation';
import type { HubV1ApiStop } from '@tmlmobilidade/go-types-hub';
import { getGoHubUrl, type GoHubResponse } from '@/utils/go-hub';
import { type FeatureCollection, type Point } from 'geojson';
import { createContext, type PropsWithChildren, useCallback, useContext, useMemo } from 'react';
import useSWR from 'swr';

/* * */

interface StopsContextState {
	actions: {
		getStopById: (stopId: string) => HubV1ApiStop | undefined
		getStopByIdGeoJsonFC: (stopId: string) => FeatureCollection<Point, MapOverlayStopsGeoJsonProperties> | undefined
		getStopLocationById: (stopId: string) => string | undefined
	}
	data: {
		stops: HubV1ApiStop[]
	}
	flags: {
		loading: boolean
	}
}

/* * */

const StopsContext = createContext<StopsContextState | undefined>(undefined);

export const useStopsContext = () => {
	const context = useContext(StopsContext);
	if (!context) {
		throw new Error('useStopsContext must be used within a StopsContextProvider');
	}
	return context;
};

/* * */

export const StopsContextProvider = ({ children }: PropsWithChildren) => {
	//

	//
	// A. Fetch data

	const { data: allStopsResponse, isLoading: allStopsLoading } = useSWR<GoHubResponse<HubV1ApiStop[]>, Error>(getGoHubUrl('network', 'stops'));
	const allStopsData = useMemo(() => allStopsResponse?.data.map(stop => ({
		...stop,
		line_ids: stop.line_ids.map(normalizeReferenceId),
	})) ?? [], [allStopsResponse]);

	//
	// B. Handle actions

	const stopsById = useMemo(() => {
		const entries = new Map(allStopsData.map(stop => [stop._id, stop]));
		for (const stop of allStopsData) {
			for (const id of stop.legacy_ids) {
				if (id && !entries.has(id)) entries.set(id, stop);
			}
		}
		return entries;
	}, [allStopsData]);

	const getStopById = useCallback((stopId: string): HubV1ApiStop | undefined => {
		return stopsById.get(stopId);
	}, [stopsById]);

	const getStopByIdGeoJsonFC = useCallback((stopId: string): FeatureCollection<Point, MapOverlayStopsGeoJsonProperties> | undefined => {
		const foundStop = getStopById(stopId);
		if (!foundStop) return;
		const base = getBaseGeoJsonFeatureCollection<Point, MapOverlayStopsGeoJsonProperties>();
		const stopFC = transformStopDataIntoGeoJsonFeature(foundStop);
		if (!stopFC) return;
		base.features.push(stopFC);
		return base;
	}, [getStopById]);

	const getStopLocationById = useCallback((stopId: string): string | undefined => {
		const foundStop = getStopById(stopId);
		if (!foundStop) return;
		return formatStopLocation(foundStop.locality_name ?? undefined, foundStop.municipality_name);
	}, [getStopById]);

	//
	// C. Define context value

	const contextValue: StopsContextState = useMemo(() => ({
		actions: {
			getStopById,
			getStopByIdGeoJsonFC,
			getStopLocationById,
		},
		data: {
			stops: allStopsData ?? [],
		},
		flags: {
			loading: allStopsLoading,
		},
	}), [allStopsData, allStopsLoading, getStopById, getStopByIdGeoJsonFC, getStopLocationById]);

	//
	// D. Render components

	return (
		<StopsContext.Provider value={contextValue}>
			{children}
		</StopsContext.Provider>
	);

	//
};
