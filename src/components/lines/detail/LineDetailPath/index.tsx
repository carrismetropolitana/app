/* * */

import { NoDataLabel } from '@/components/common/NoDataLabel';
import { Waypoint } from '@/components/lines/waypoints/Waypoint';
import { useLineDetailContext } from '@/contexts/LineDetail.context';
import { useOperationalDateContext } from '@/contexts/OperationalDate.context';
import { useStopEtas } from '@/hooks/useStopEtas';
import { type NextArrival } from '@/types/timetables.types';
import { getPatternArrivals } from '@/utils/pattern-arrivals';
import { useMemo } from 'react';
import { View } from 'react-native';

import { useStyles } from './styles';

/* * */

export function LineDetailPath() {
	//

	//
	// A. Setup variables

	const styles = useStyles();

	const lineDetailContext = useLineDetailContext();
	const operationalDateContext = useOperationalDateContext();
	const pattern = lineDetailContext.data.selected_pattern;
	const selectedWaypoint = lineDetailContext.data.selected_waypoint;
	const selectedDate = operationalDateContext.data.selected_date?.operational_date;

	//
	// B. Fetch data

	const { data: etaResponse } = useStopEtas(operationalDateContext.flags.today ? selectedWaypoint?.stop_id : undefined);

	//
	// C. Transform data

	const arrivals = useMemo<NextArrival[]>(() => {
		if (!pattern || !selectedWaypoint || !selectedDate || !operationalDateContext.flags.today) return [];
		return getPatternArrivals(pattern, selectedWaypoint.stop_id, selectedDate, etaResponse?.data)
			.filter(arrival => arrival.stop_sequence === selectedWaypoint.stop_sequence)
			.map((arrival): NextArrival => ({
				type: arrival.estimated_arrival_unix === null ? 'scheduled' : 'realtime',
				unixTs: (arrival.estimated_arrival_unix ?? arrival.scheduled_arrival_unix) * 1000,
			}))
			.sort((a, b) => a.unixTs - b.unixTs);
	}, [etaResponse, operationalDateContext.flags.today, pattern, selectedDate, selectedWaypoint]);

	const sortedStops = useMemo(() => {
		return [...pattern?.path ?? []].sort((a, b) => a.stop_sequence - b.stop_sequence);
	}, [pattern]);

	//
	// D. Render components

	if (!sortedStops.length) {
		return <NoDataLabel />;
	}

	return (
		<View style={styles.container}>
			{sortedStops.map((waypoint, index) => {
				const isSelected = selectedWaypoint?.stop_id === waypoint.stop_id && selectedWaypoint.stop_sequence === waypoint.stop_sequence;
				return (
					<Waypoint
						key={`${waypoint.stop_id}-${waypoint.stop_sequence}`}
						arrivals={isSelected ? arrivals : []}
						isFirstStop={index === 0}
						isLastStop={index === sortedStops.length - 1}
						isSelected={isSelected}
						stopCount={sortedStops.length}
						waypointData={waypoint}
					/>
				);
			})}
		</View>
	);

	//
}
