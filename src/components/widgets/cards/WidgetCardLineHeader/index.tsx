/* * */

import { LineBadge } from '@/components/lines/LineBadge';
import { useLinesContext } from '@/contexts/Lines.context';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useStyles } from './styles';
import type { HubV1ApiPattern } from '@tmlmobilidade/go-types-hub';

/* * */

interface WidgetCardLineHeaderProps {
	patternId: string
}

/* * */

export function WidgetCardLineHeader({ patternId }: WidgetCardLineHeaderProps) {
	//

	//
	// A. Setup variables

	const styles = useStyles();

	const { actions: { getValidPatternVersionForOperationalDate } } = useLinesContext();

	const [patternData, setPatternData] = useState<HubV1ApiPattern | undefined >();

	//
	// B. Transform data

	useEffect(() => {
		let cancelled = false;
		void getValidPatternVersionForOperationalDate(patternId).then((data) => {
			if (!cancelled) setPatternData(data);
		});
		return () => {
			cancelled = true;
		};
	}, [getValidPatternVersionForOperationalDate, patternId]);

	//
	// C. Render components

	return (
		<View style={styles.container}>
			<LineBadge
				lineId={patternData?.line_id}
				size="md"
			/>
			<Text style={styles.title}>
				{patternData?.headsign}
			</Text>
		</View>
	);

	//
}
