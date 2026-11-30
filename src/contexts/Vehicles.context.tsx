/* * */

import { type MapOverlayVehiclesGeoJsonProperties, transformVehicleDataIntoGeoJsonFeature } from '@/components/map/overlays/MapOverlayVehicles';
import { getBaseGeoJsonFeatureCollection } from '@/core-replica';
import { useVehicleMetadata } from '@/hooks/useVehicleMetadata';
import { normalizeReferenceId } from '@/utils/alerts';
import { getGoHubUrl, type GoHubResponse } from '@/utils/go-hub';
import type { HubV1ApiVehiclePosition } from '@tmlmobilidade/go-types-hub';
import { type FeatureCollection, type Point } from 'geojson';

import { createContext, type PropsWithChildren, useCallback, useContext, useMemo } from 'react';
import useSWR from 'swr';

/* * */

interface VehiclesContextState {
	actions: {
		getAllVehicles: () => undefined | HubV1ApiVehiclePosition[]
		getAllVehiclesGeoJsonFC: () => FeatureCollection<Point, MapOverlayVehiclesGeoJsonProperties> | undefined
		getVehicleById: (vehicleId: string) => undefined | HubV1ApiVehiclePosition
		getVehicleByIdGeoJsonFC: (vehicleId: string) => FeatureCollection<Point, MapOverlayVehiclesGeoJsonProperties> | undefined
		getVehiclesByLineId: (lineId: string) => HubV1ApiVehiclePosition[]
		getVehiclesByLineIdGeoJsonFC: (lineId: string) => FeatureCollection<Point, MapOverlayVehiclesGeoJsonProperties> | undefined
		getVehiclesByPatternId: (patternId: string) => HubV1ApiVehiclePosition[]
		getVehiclesByPatternIdGeoJsonFC: (patternId: string) => FeatureCollection<Point, MapOverlayVehiclesGeoJsonProperties> | undefined
		getVehiclesByTripId: (tripId: string) => HubV1ApiVehiclePosition[]
		getVehiclesByTripIdGeoJsonFC: (tripId: string) => FeatureCollection<Point, MapOverlayVehiclesGeoJsonProperties> | undefined
	}
	data: {
		vehicles: HubV1ApiVehiclePosition[]
	}
	flags: {
		loading: boolean
	}
}

/* * */

const VehiclesContext = createContext<undefined | VehiclesContextState>(undefined);

export const useVehiclesContext = () => {
	const context = useContext(VehiclesContext);
	if (!context) {
		throw new Error('useVehiclesContext must be used within a VehiclesContextProvider');
	}
	return context;
};

/* * */

export const VehiclesContextProvider = ({ children }: PropsWithChildren) => {
	//

	//
	// A. Fetch data

	const { data: allVehiclesResponse, isLoading: allVehiclesLoading } = useSWR<GoHubResponse<HubV1ApiVehiclePosition[]>, Error>(getGoHubUrl('vehicles', 'positions'), { refreshInterval: 5_000 });
	const vehicleMetadata = useVehicleMetadata();
	const getVehicleMetadata = vehicleMetadata.actions.getMetadataForVehicleId;

	const allVehiclesData = useMemo(() => {
		return (allVehiclesResponse?.data ?? []).filter((vehicle) => {
			if (Math.floor((vehicle.received_at ?? 0) / 1000) <= Math.floor(Date.now() / 1000) - 180) return false;
			if (!Number.isFinite(vehicle.latitude) || !Number.isFinite(vehicle.longitude)) return false;
			if (vehicle.latitude < 38 || vehicle.latitude > 39.5) return false;
			if (vehicle.longitude < -10 || vehicle.longitude > -8) return false;
			return true;
		});
	}, [allVehiclesResponse]);

	//
	// B. Transform data

	const transformVehicle = useCallback((vehicle: HubV1ApiVehiclePosition) => {
		return transformVehicleDataIntoGeoJsonFeature(vehicle, getVehicleMetadata(vehicle.vehicle_id)?.contactless ?? false);
	}, [getVehicleMetadata]);

	//
	// C. Handle actions

	const getVehicleById = useCallback((vehicleId: string): undefined | HubV1ApiVehiclePosition => {
		return allVehiclesData.find(vehicle => vehicle._id === vehicleId || vehicle.vehicle_id === vehicleId);
	}, [allVehiclesData]);

	const getVehicleByIdGeoJsonFC = useCallback((vehicleId: string): FeatureCollection<Point, MapOverlayVehiclesGeoJsonProperties> | undefined => {
		const vehicle = getVehicleById(vehicleId);
		if (!vehicle) return;
		const collection = getBaseGeoJsonFeatureCollection<Point, MapOverlayVehiclesGeoJsonProperties>();
		const feature = transformVehicle(vehicle);
		if (feature) collection.features.push(feature);
		return collection;
	}, [getVehicleById, transformVehicle]);

	const getAllVehicles = useCallback((): undefined | HubV1ApiVehiclePosition[] => {
		return allVehiclesData;
	}, [allVehiclesData]);

	const getAllVehiclesGeoJsonFC = useCallback(() => {
		const collection = getBaseGeoJsonFeatureCollection<Point, MapOverlayVehiclesGeoJsonProperties>();
		collection.features = allVehiclesData.map(transformVehicle).filter(i => !!i);
		return collection;
	}, [allVehiclesData, transformVehicle]);

	const getVehiclesByLineId = useCallback((lineId: string): HubV1ApiVehiclePosition[] => {
		return allVehiclesData.filter(vehicle => vehicle.route_short_name === normalizeReferenceId(lineId));
	}, [allVehiclesData]);

	const getVehiclesByLineIdGeoJsonFC = useCallback((lineId: string) => {
		const foundVehicles = getVehiclesByLineId(lineId);
		if (!foundVehicles) return;
		const collection = getBaseGeoJsonFeatureCollection<Point, MapOverlayVehiclesGeoJsonProperties>();
		collection.features = foundVehicles.map(transformVehicle).filter(i => !!i);
		return collection;
	}, [getVehiclesByLineId, transformVehicle]);

	const getVehiclesByPatternId = useCallback((patternId: string): HubV1ApiVehiclePosition[] => {
		return allVehiclesData.filter(vehicle => vehicle.pattern_id === patternId
			|| (!patternId.startsWith('[') && normalizeReferenceId(vehicle.pattern_id) === patternId));
	}, [allVehiclesData]);

	const getVehiclesByPatternIdGeoJsonFC = useCallback((patternId: string) => {
		const foundVehicles = getVehiclesByPatternId(patternId);
		if (!foundVehicles) return;
		const collection = getBaseGeoJsonFeatureCollection<Point, MapOverlayVehiclesGeoJsonProperties>();
		collection.features = foundVehicles.map(transformVehicle).filter(i => !!i);
		return collection;
	}, [getVehiclesByPatternId, transformVehicle]);

	const getVehiclesByTripId = useCallback((tripId: string): HubV1ApiVehiclePosition[] => {
		return allVehiclesData.filter(vehicle => vehicle.trip_id === tripId);
	}, [allVehiclesData]);

	const getVehiclesByTripIdGeoJsonFC = useCallback((tripId: string) => {
		const foundVehicles = getVehiclesByTripId(tripId);
		if (!foundVehicles) return;
		const collection = getBaseGeoJsonFeatureCollection<Point, MapOverlayVehiclesGeoJsonProperties>();
		collection.features = foundVehicles.map(transformVehicle).filter(i => !!i);
		return collection;
	}, [getVehiclesByTripId, transformVehicle]);

	//
	// D. Define context value

	const contextValue: VehiclesContextState = useMemo(() => ({
		actions: {
			getAllVehicles,
			getAllVehiclesGeoJsonFC,
			getVehicleById,
			getVehicleByIdGeoJsonFC,
			getVehiclesByLineId,
			getVehiclesByLineIdGeoJsonFC,
			getVehiclesByPatternId,
			getVehiclesByPatternIdGeoJsonFC,
			getVehiclesByTripId,
			getVehiclesByTripIdGeoJsonFC,
		},
		data: {
			vehicles: allVehiclesData,
		},
		flags: {
			loading: allVehiclesLoading,
		},
	}), [getAllVehicles, getAllVehiclesGeoJsonFC, getVehicleById, getVehicleByIdGeoJsonFC, getVehiclesByLineId, getVehiclesByLineIdGeoJsonFC, getVehiclesByPatternId, getVehiclesByPatternIdGeoJsonFC, getVehiclesByTripId, getVehiclesByTripIdGeoJsonFC, allVehiclesData, allVehiclesLoading]);

	//
	// E. Render components

	return (
		<VehiclesContext.Provider value={contextValue}>
			{children}
		</VehiclesContext.Provider>
	);

	//
};
