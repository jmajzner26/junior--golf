import React from 'react';
import { createStore } from "./vanilla.js";
const identity = (arg) => arg;
export function useStore(api, selector = identity) {
    const slice = React.useSyncExternalStore(api.subscribe, React.useCallback(() => selector(api.getState()), [api, selector]), React.useCallback(() => selector(api.getInitialState()), [api, selector]));
    React.useDebugValue(slice);
    return slice;
}
const createImpl = (createState) => {
    const api = createStore(createState);
    const useBoundStore = (selector) => useStore(api, selector);
    Object.assign(useBoundStore, api);
    return useBoundStore;
};
export const create = ((createState) => createState ? createImpl(createState) : createImpl);
