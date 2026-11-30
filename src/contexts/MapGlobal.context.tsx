/* * */

import type { StyleSpecification } from '@maplibre/maplibre-react-native';

import { MAP_STYLES, type MapStyle, pinMapStyleSprite } from '@/components/map/configs/map-styles';
import { createContext, type PropsWithChildren, useContext, useMemo } from 'react';
import useSWR from 'swr';

/* * */

interface MapGlobalContextState {
	data: {
		style: MapStyle
		style_specification: StyleSpecification | undefined
	}
	flags: {
		is_loading: boolean
	}
}

/* * */

const MapGlobalContext = createContext<MapGlobalContextState | undefined>(undefined);

export function useMapGlobalContext() {
	const context = useContext(MapGlobalContext);
	if (!context) {
		throw new Error('useMapGlobalContext must be used within a MapGlobalContextProvider');
	}
	return context;
}

/* * */

export const MapGlobalContextProvider = ({ children }: PropsWithChildren) => {
	//

	//
	// A. Setup variables

	const { data: hostedStyle, isLoading } = useSWR<StyleSpecification>(MAP_STYLES.map.value);

	const contextValue: MapGlobalContextState = useMemo(() => ({
		data: {
			style: 'map',
			style_specification: hostedStyle && pinMapStyleSprite(hostedStyle),
		},
		flags: {
			is_loading: isLoading,
		},
	}), [hostedStyle, isLoading]);

	//
	// E. Render components

	return (
		<MapGlobalContext.Provider value={contextValue}>
			{children}
		</MapGlobalContext.Provider>
	);

	//
};
