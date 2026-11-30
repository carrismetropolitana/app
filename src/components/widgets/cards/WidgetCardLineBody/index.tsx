/* * */

import { type WidgetLine } from '@/schemas/widgets';
import type { HubV1ApiPattern } from '@tmlmobilidade/go-types-hub';
import { type Point } from 'geojson';
import { type CameraRef } from '@maplibre/maplibre-react-native';

import { MapOverlayPath, type MapOverlayPathWaypointGeoJsonProperties, getPatternShapeFeatureCollection, transformWaypointDataIntoGeoJsonFeature } from '@/components/map/overlays/MapOverlayPath';
import { MapOverlayVehicles, mapOverlayVehicles_TopLayerId } from '@/components/map/overlays/MapOverlayVehicles';
import { MapView } from '@/components/map/view/MapView';
import { useLinesContext } from '@/contexts/Lines.context';
import { useStopsContext } from '@/contexts/Stops.context';
import { useVehiclesContext } from '@/contexts/Vehicles.context';
import { getBaseGeoJsonFeatureCollection } from '@/core-replica';

import { bbox } from '@turf/turf';

import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useStyles } from './styles';

/* * */

interface WidgetCardLineBodyProps {
	data: WidgetLine
}

/* * */

export function WidgetCardLineBody({ data }: WidgetCardLineBodyProps) {
	//

	//
	// A. Setup variables

	const styles = useStyles();

	const linesContext = useLinesContext();
	const stopsContext = useStopsContext();
	const vehiclesContext = useVehiclesContext();

	const [isLoading, setIsLoading] = useState(true);

	const [currentPatternData, setCurrentPatternData] = useState<HubV1ApiPattern | undefined>(undefined);

	//
	// B. Fetch data

	const patternId = data.properties.pattern_id;
	const getPattern = linesContext.actions.getValidPatternVersionForOperationalDate;

	useEffect(() => {
		setCurrentPatternData(undefined);
		if (!patternId) {
			setIsLoading(false);
			return;
		}
		let cancelled = false;
		setIsLoading(true);
		void getPattern(patternId).then((pattern) => {
			if (cancelled) return;
			setCurrentPatternData(pattern);
			setIsLoading(false);
		});
		return () => {
			cancelled = true;
		};
	}, [getPattern, patternId]);

	//
	// C. Transform data

	const availableVehiclesDataFC = useMemo(() => {
		if (!data.properties.pattern_id) return;
		return vehiclesContext.actions.getVehiclesByPatternIdGeoJsonFC(data.properties.pattern_id);
	}, [data.properties.pattern_id, vehiclesContext.data.vehicles]);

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
	// D. Handle actions

	const handleDidFinishLoadingMap = (cameraRef: CameraRef) => {
		// Skip if no shape data
		if (!shapeDataFC) return false;
		// Calculate feature bounds
		const featureBounds = bbox(shapeDataFC);
		// Fit map to bounds
		cameraRef.fitBounds(
			[featureBounds[0], featureBounds[1], featureBounds[2], featureBounds[3]],
			{
				duration: 0,
				padding: { bottom: 50, left: 50, right: 50, top: 50 },
			},
		);
		// Return true to indicate success
		// and avoid further attempts
		return true;
	};

	//
	// E. Render components

	if (isLoading) {
		return (
			<View style={[styles.container, styles.loading]}>
				<ActivityIndicator size="large" />
			</View>
		);
	}

	return (
		<View style={styles.container}>
			<MapView
				onDidFinishLoadingMap={handleDidFinishLoadingMap}
				vehiclesCounterQty={availableVehiclesDataFC?.features.length ?? 0}
			>
				<MapOverlayPath
					belowLayerId={mapOverlayVehicles_TopLayerId}
					shapeData={shapeDataFC}
					waypointsData={waypointsDataFC}
				/>
				<MapOverlayVehicles
					vehiclesDataFC={availableVehiclesDataFC}
				/>
			</MapView>
		</View>
	);

	//
}
