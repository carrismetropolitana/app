/* * */

import { NoDataLabel } from '@/components/common/NoDataLabel';
import { LineBadge } from '@/components/lines/LineBadge';
import { ListSection } from '@/components/list/ListSection';
import { ListSectionItemProps } from '@/components/list/ListSectionItem';
import { ListTitle } from '@/components/list/ListTitle';
import { useStopDetailContext } from '@/contexts/StopDetail.context';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useStyles } from './styles';

/* * */

export function StopDetailLines() {
	//

	//
	// A. Setup variables

	const styles = useStyles();
	const stopDetailContext = useStopDetailContext();

	const { t } = useTranslation();
	const title = t($ => $.stops.StopDetailLines.title);

	//
	// B. Transform data

	const availablePatternsList: ListSectionItemProps[] = useMemo(() => {
		// Skip if no patterns are available
		if (!stopDetailContext.data.available_patterns?.length) return [];
		// Prepare patterns list
		return stopDetailContext.data.available_patterns.map(item => ({
			icon: <LineBadge lineId={item.line_id} withAlertIcon />,
			key: item._id.toString(),
			label: item.headsign,
			onPress: () => router.navigate(`/(modals)/(line-modal)/${item.line_id}`),
		}));
	}, [stopDetailContext.data.available_patterns]);

	//
	// C. Render components

	if (stopDetailContext.flags.loading) {
		return (
			<View
				accessibilityLabel={title}
				accessibilityRole="progressbar"
				accessibilityState={{ busy: true }}
				style={styles.container}
				accessible
			>
				<ListTitle title={title} />
				<View importantForAccessibility="no-hide-descendants" style={styles.rows} accessibilityElementsHidden>
					{(['60%', '45%', '55%'] as const).map(width => (
						<View key={width} style={styles.row}>
							<View style={styles.badge} />
							<View style={[styles.destination, { width }]} />
						</View>
					))}
				</View>
			</View>
		);
	}

	if (!availablePatternsList.length) {
		return <NoDataLabel text={t($ => $.stops.StopDetailLines.no_data)} />;
	}

	return (
		<ListSection
			items={availablePatternsList}
			title={title}
		/>
	);

	//
}
