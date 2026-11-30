/* * */

import { FavoriteToggle } from '@/components/common/FavoriteToggle';
import { StopDisplayTts } from '@/components/stops/StopDisplayTts';
import { useAccountContext } from '@/contexts/Account.context';
import { useStopDetailContext } from '@/contexts/StopDetail.context';
import { useStopsContext } from '@/contexts/Stops.context';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { useStyles } from './styles';

/* * */

export function StopDetailHeader() {
	//

	//
	// A. Setup variables

	const styles = useStyles();

	const stopsContext = useStopsContext();
	const accountContext = useAccountContext();
	const stopDetailContext = useStopDetailContext();

	//
	// B. Transform data

	const stop = stopDetailContext.data.selected_stop;
	const matchesStop = (id: string) => !!stop && stopsContext.actions.getStopById(id)?._id === stop._id;
	const isFavoriteStop = stop && accountContext.data.account?.favorites.stop_ids.some(matchesStop);

	const stopLocation = useMemo(() => {
		if (!stopDetailContext.data.selected_stop_id) return;
		return stopsContext.actions.getStopLocationById(stopDetailContext.data.selected_stop_id);
	}, [stopDetailContext.data.selected_stop_id, stopsContext.data.stops]);

	//
	// C. Handle actions

	const handleToggleFavorite = (value: boolean) => {
		const favoriteIds = accountContext.data.ref.current?.favorites.stop_ids;
		if (!stop || !favoriteIds) return;
		const nextIds = favoriteIds.filter(id => !matchesStop(id));
		if (value) nextIds.push(stop._id);
		accountContext.actions.update('favorites.stop_ids', nextIds);
	};

	//
	// D. Render components

	if (!stopDetailContext.data.selected_stop) {
		return null;
	}

	return (
		<View style={styles.container}>

			<View style={styles.row}>
				<View style={styles.detailsWrapper}>
					<Text style={styles.name}>{stopDetailContext.data.selected_stop.name}</Text>
					{stopLocation && <Text style={styles.location}>{stopLocation}</Text>}
				</View>
				<View style={styles.actionsWrapper}>
					<StopDisplayTts stopId={stopDetailContext.data.selected_stop._id.toString()} />
					<FavoriteToggle
						isActive={isFavoriteStop}
						onToggle={handleToggleFavorite}
					/>
				</View>
			</View>

			<View style={styles.row}>
				<Text style={styles.metadata}>#{stopDetailContext.data.selected_stop_id}</Text>
				<Text style={styles.metadata}>{stopDetailContext.data.selected_stop.latitude}, {stopDetailContext.data.selected_stop.longitude}</Text>
			</View>
		</View>
	);

	//
}
