/* * */

import type { StyleSpecification } from '@maplibre/maplibre-react-native';

/* * */

export type MapStyle = 'map';

interface MapStyleConfig {
	max_zoom: number
	min_zoom: number
	value: string
}

/* * */

export const MAP_STYLES: Record<MapStyle, MapStyleConfig> = {

	map: {
		max_zoom: 18,
		min_zoom: 5,
		value: 'https://maps.carrismetropolitana.pt/styles/default/style.json',
	},

};

/* * */

const OSM_LIBERTY_SPRITE = 'https://maputnik.github.io/osm-liberty/sprites/osm-liberty';
const OSM_LIBERTY_SPRITE_PINNED = 'https://raw.githubusercontent.com/maputnik/osm-liberty/da161553f7d22e91f9571e545b6af1ca42ae8e17/sprites/osm-liberty';

export function pinMapStyleSprite(style: StyleSpecification): StyleSpecification {
	if (style.sprite !== OSM_LIBERTY_SPRITE) return style;

	// The sprite index and PNG are cached independently. Use one revision for both files.
	return { ...style, sprite: OSM_LIBERTY_SPRITE_PINNED };
}
