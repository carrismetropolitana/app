/* * */

import { useSystemVariables } from '@/theme/global';
import { StyleSheet } from 'react-native';

/* * */

export const useStyles = () => {
	const systemVariables = useSystemVariables();

	return StyleSheet.create({
		badge: {
			backgroundColor: systemVariables.border[100],
			borderRadius: 999,
			height: 30,
			width: 75,
		},
		container: {
			paddingBottom: 10,
			width: '100%',
		},
		destination: {
			backgroundColor: systemVariables.border[100],
			borderRadius: 4,
			flexShrink: 1,
			height: 14,
		},
		row: {
			alignItems: 'center',
			backgroundColor: systemVariables.background[100],
			borderBottomColor: systemVariables.border[100],
			borderBottomWidth: 1,
			flexDirection: 'row',
			gap: 20,
			padding: 20,
		},
		rows: {
			borderTopColor: systemVariables.border[100],
			borderTopWidth: 1,
		},
	});
};
