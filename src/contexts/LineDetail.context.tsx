/* * */

import { useLinesContext } from "@/contexts/Lines.context";
import { useOperationalDateContext } from "@/contexts/OperationalDate.context";
import { normalizeReferenceId } from "@/utils/alerts";
import type { HubV1ApiLine, HubV1ApiPattern, HubV1ApiPatternWaypoint, HubV1ApiRoute } from "@tmlmobilidade/go-types-hub";
import {createContext,PropsWithChildren,useCallback,useContext,useEffect,useMemo, useState } from "react";

/* * */

interface LineDetailContextState {
    actions: {
        selectPatternId: (patternId: string) => void;
        selectTripIds: (tripIds: string[] | undefined) => void;
        selectWaypointId: (stopId?: string, stopSequence?: number) => void;
    };
    data: {
        available_patterns: HubV1ApiPattern[];
        available_routes: HubV1ApiRoute[];
        selected_line: HubV1ApiLine | undefined;
        selected_line_id: string | undefined;
        selected_pattern: HubV1ApiPattern | undefined;
        selected_pattern_id: string | undefined;
        selected_trip_ids: string[] | undefined;
        selected_waypoint: undefined | HubV1ApiPatternWaypoint;
    };
    flags: {
        loading: boolean;
    };
}

/* * */

const LineDetailContext = createContext<LineDetailContextState | undefined>(undefined);

export const useLineDetailContext = () => {
    const context = useContext(LineDetailContext);
    if (!context) {
        throw new Error("useLineDetailContext must be used within a LineDetailContextProvider");
    }
    return context;
};

/* * */

export const LineDetailContextProvider = ({children,initialPatternId,initialTripIds,lineId}: PropsWithChildren<{initialPatternId?: string, initialTripIds?: string[], lineId: string}>) => {
    //
    //

    // A. Setup variables

    const linesContext = useLinesContext();
    const operationalDateContext = useOperationalDateContext();
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [availablePatternsData, setAvailablePatternsData] = useState<HubV1ApiPattern[]>([]);
    const [selectedPatternId, setSelectedPatternId] = useState<string | undefined>(initialPatternId);
    const [selectedTripIds, setSelectedTripIds] = useState<string[] | undefined>(initialTripIds);
    const [selectedWaypointData, setSelectedWaypointData] = useState<undefined | HubV1ApiPatternWaypoint>();

    //
    // B. Transform data
    
    const selectedLineData = useMemo(() => {
        if (!lineId) return;
        return linesContext.actions.getLineDataById(lineId);
    }, [lineId, linesContext.actions]);
    
    const availableRoutesData = useMemo(() => {
        if (!selectedLineData) return [];
        return (linesContext.data?.routes.filter((route) => selectedLineData.route_ids.includes(route._id)) ?? []);
    }, [linesContext.data?.routes, selectedLineData]);
    
    const selectedOperationalDate = operationalDateContext.data.selected_date?.operational_date_int;
    const getPattern = linesContext.actions.getValidPatternVersionForOperationalDate;

    useEffect(() => {
        setAvailablePatternsData([]);
        setSelectedWaypointData(undefined);
        if (!selectedLineData || !selectedOperationalDate) {
            setIsLoading(false);
            return;
        }

        let cancelled = false;
        setIsLoading(true);
        void Promise.all(selectedLineData.pattern_ids.map(patternId => getPattern(patternId, selectedOperationalDate)))
            .then((patterns) => {
                if (cancelled) return;
                const sortedPatterns = patterns.filter(pattern => !!pattern).sort((a, b) => a._id.localeCompare(b._id));
                setAvailablePatternsData(sortedPatterns);
                setSelectedPatternId((currentId) => {
                    const currentPattern = sortedPatterns.find(pattern => pattern._id === currentId
                        || (!currentId?.startsWith('[') && normalizeReferenceId(pattern._id) === currentId));
                    return currentPattern?._id ?? sortedPatterns[0]?._id;
                });
            })
            .finally(() => {
                if (!cancelled) setIsLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [getPattern, selectedLineData, selectedOperationalDate]);

    const selectedPatternData = availablePatternsData.find(pattern => pattern._id === selectedPatternId);

    //
    // D. Handle actions

    const selectPatternId = (patternId: string) => {
        setSelectedPatternId(patternId);
        setSelectedWaypointData(undefined);
    };
        const selectTripIds = (tripIds: string[] | undefined) => {setSelectedTripIds(tripIds)};
        const selectWaypointId = useCallback(
        (stopId?: string, stopSequence?: number) => {
            // Return early if active waypoint is already selected
            if (selectedWaypointData?.stop_id === stopId && selectedWaypointData?.stop_sequence === stopSequence) return setSelectedWaypointData(undefined);
            // Find the waypoint in the active pattern that matches the stop id and stop sequence
            const foundWaypoint = selectedPatternData?.path.find(
                (waypoint) => waypoint.stop_id === stopId && waypoint.stop_sequence === stopSequence);
            // Update the state
            if (foundWaypoint) setSelectedWaypointData(foundWaypoint);
        },
        [selectedWaypointData, selectedPatternData]);

    //
    // E. Define context value

    const contextValue: LineDetailContextState = useMemo(() => (
        {
            actions: {
                selectPatternId,
                selectTripIds,
                selectWaypointId,
            },
            data: {
                available_patterns: availablePatternsData,
                available_routes: availableRoutesData,
                selected_line: selectedLineData,
                selected_line_id: lineId,
                selected_pattern: selectedPatternData,
                selected_pattern_id: selectedPatternId,
                selected_trip_ids: selectedTripIds,
                selected_waypoint: selectedWaypointData,
            },
            flags: {
                loading: isLoading,
            },
        }),
        [selectWaypointId,availablePatternsData,availableRoutesData,selectedLineData,lineId,selectedPatternData,selectedPatternId,selectedTripIds,selectedWaypointData,isLoading]);

    //
    // F. Render components

    return (
        <LineDetailContext.Provider value={contextValue}> 
        {children} 
        </LineDetailContext.Provider>
        );
    //
};
