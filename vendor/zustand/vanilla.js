const createStoreImpl = (createState) => {
    let state;
    const listeners = new Set();
    const setState = (partial, replace) => {
        // TODO: Remove type assertion once https://github.com/microsoft/TypeScript/issues/37663 is resolved
        // https://github.com/microsoft/TypeScript/issues/37663#issuecomment-759728342
        const nextState = typeof partial === 'function'
            ? partial(state)
            : partial;
        if (!Object.is(nextState, state)) {
            const previousState = state;
            state =
                (replace ?? (typeof nextState !== 'object' || nextState === null))
                    ? nextState
                    : Object.assign({}, state, nextState);
            listeners.forEach((listener) => listener(state, previousState));
        }
    };
    const getState = () => state;
    const getInitialState = () => initialState;
    const subscribe = (listener) => {
        listeners.add(listener);
        // Unsubscribe
        return () => listeners.delete(listener);
    };
    const api = { setState, getState, getInitialState, subscribe };
    const initialState = (state = createState(setState, getState, api));
    return api;
};
export const createStore = ((createState) => createState ? createStoreImpl(createState) : createStoreImpl);
