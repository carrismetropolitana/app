/* * */

import { type MapOverlayPathShapeGeoJsonProperties, MapOverlayPathWaypointGeoJsonProperties, getPatternShapeFeatureCollection, transformWaypointDataIntoGeoJsonFeature } from '@/components/map/overlays/MapOverlayPath';
import { type MapOverlayVehiclesGeoJsonProperties } from '@/components/map/overlays/MapOverlayVehicles';
import { useVehicleMetadata } from '@/hooks/useVehicleMetadata';
import { useLinesContext } from '@/contexts/Lines.context';
import { useVehiclesContext } from '@/contexts/Vehicles.context';
import { getBaseGeoJsonFeatureCollection } from '@/core-replica';
import type { HubV1ApiPattern, HubV1ApiVehicleMetadata, HubV1ApiVehiclePosition } from '@tmlmobilidade/go-types-hub';
import { type FeatureCollection, type LineString, type Point } from 'geojson';
import { createContext, type PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';

import { useStopsContext } from './Stops.context';

/* * */

interface VehicleDetailContextState {
	data: {
		metadata: HubV1ApiVehicleMetadata | null
		pattern: HubV1ApiPattern | undefined
		shape_fc: FeatureCollection<LineString, MapOverlayPathShapeGeoJsonProperties> | undefined
		vehicle: undefined | HubV1ApiVehiclePosition
		vehicle_fc: FeatureCollection<Point, MapOverlayVehiclesGeoJsonProperties> | undefined
		waypoints_fc: FeatureCollection<Point, MapOverlayPathWaypointGeoJsonProperties> | undefined
	}
	flags: {
		loading: boolean
	}
}

/* * */

const VehicleDetailContext = createContext<undefined | VehicleDetailContextState>(undefined);

export function useVehicleDetailContext() {
	const context = useContext(VehicleDetailContext);
	if (!context) {
		throw new Error('useVehicleDetailContext must be used within a VehicleDetailContextProvider');
	}
	return context;
}

/* * */

export const VehicleDetailContextProvider = ({ children, vehicleId }: PropsWithChildren<{ vehicleId: string }>) => {
	//

	//
	// A. Setup variables

	const linesContext = useLinesContext();
	const stopsContext = useStopsContext();
	const vehiclesContext = useVehiclesContext();
	const vehicleMetadata = useVehicleMetadata();
	const getPattern = linesContext.actions.getValidPatternVersionForOperationalDate;
	const getVehicleGeoJson = vehiclesContext.actions.getVehicleByIdGeoJsonFC;

	const [isLoading, setIsLoading] = useState(true);

	const [currentPatternData, setCurrentPatternData] = useState<HubV1ApiPattern | undefined>(undefined);

	//
	// B. Transform data

	const vehicleData = useMemo(() => {
		if (!vehicleId) return;
		return vehiclesContext.actions.getVehicleById(vehicleId);
	}, [vehicleId, vehiclesContext.data.vehicles]);

	const vehicleDataFC = useMemo(() => {
		if (!vehicleId) return;
		return getVehicleGeoJson(vehicleId);
	}, [getVehicleGeoJson, vehicleId]);

	const metadataData = useMemo(() => {
		return vehicleMetadata.actions.getMetadataForVehicleId(vehicleData?.vehicle_id ?? vehicleId) ?? null;
	}, [vehicleData?.vehicle_id, vehicleId, vehicleMetadata.actions]);

	const patternId = vehicleData?.pattern_id;
	const operationalDate = vehicleData?.operational_date;

	useEffect(() => {
		setCurrentPatternData(undefined);
		if (!patternId) {
			setIsLoading(false);
			return;
		}
		let cancelled = false;
		setIsLoading(true);
		void getPattern(patternId, operationalDate).then((pattern) => {
			if (cancelled) return;
			setCurrentPatternData(pattern);
			setIsLoading(false);
		});
		return () => {
			cancelled = true;
		};
	}, [getPattern, operationalDate, patternId]);

	const shapeDataFC = useMemo(() => getPatternShapeFeatureCollection(currentPatternData), [currentPatternData]);

	const waypointsDataFC = useMemo(() => {
		if (!currentPatternData?.path) return;
		const collection = getBaseGeoJsonFeatureCollection<Point, MapOverlayPathWaypointGeoJsonProperties>();
		collection.features = currentPatternData.path
			.map((item) => {
				const stopData = stopsContext.actions.getStopById(item.stop_id);
				return transformWaypointDataIntoGeoJsonFeature(item, stopData, currentPatternData?.color, currentPatternData?.text_color);
			})
			.filter(i => !!i);
		return collection;
	}, [currentPatternData, stopsContext.actions]);

	//
	// C. Define context value

	const contextValue: VehicleDetailContextState = useMemo(() => ({
		data: {
			metadata: metadataData,
			pattern: currentPatternData,
			shape_fc: shapeDataFC,
			vehicle: vehicleData,
			vehicle_fc: vehicleDataFC,
			waypoints_fc: waypointsDataFC,
		},
		flags: {
			loading: vehicleMetadata.flags.isLoading || vehiclesContext.flags.loading || isLoading,
		},
	}), [
		vehicleData,
		vehicleDataFC,
		metadataData,
		isLoading,
		shapeDataFC,
		currentPatternData,
		vehiclesContext.flags.loading,
		vehicleMetadata.flags.isLoading,
		waypointsDataFC,
	]);

	//
	// D. Render components

	return (
		<VehicleDetailContext.Provider value={contextValue}>
			{children}
		</VehicleDetailContext.Provider>
	);

	//
};
