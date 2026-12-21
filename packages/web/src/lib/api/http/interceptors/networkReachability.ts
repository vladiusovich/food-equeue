import type { IHttpClientInterceptor } from "$lib/api/http/httpClient/IHttpClient";
import { networkState } from "$lib/stores/networkState.svelte";

export const networkReachabilityInterceptor: IHttpClientInterceptor = {
    onResponse: () => {
        networkState.setReachable();
    },
    onError: (error: unknown) => {
        const status: number | undefined = (error as any)?.response?.status;

        // No response at all, or the reverse proxy answering for an API that is down
        if (status === undefined || status === 502 || status === 503 || status === 504) {
            networkState.setUnreachable();
        } else {
            networkState.setReachable();
        }
        return Promise.reject(error);
    },
};
