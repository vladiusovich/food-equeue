import { createContext } from "svelte";
import BranchStore from "./branch.svelte";
import type { AppStoreType } from "./types/AppStoreType";
import UserStore from "./user.svelte";
import MessagesApiProvider, { type SocketEventHandlersType } from "$lib/api/socketApiListner/MessagesApiProvider";
import { io } from "socket.io-client";
import OrdersStore from "./orders.svelte";
import RuntimeDataStore from "./runtimeDataStore.svelte";
import type { RuntimeDataType } from "$lib/types/events/RuntimeDataType";
import apiUrls from "$lib/api/http/apiUrls";
import FoodServiceApi from "$lib/api/requests/FoodServiceApi";
import AxiosHttpClient from "$lib/api/http/httpClient/AxiosHttpClient";
import { createSessionLostInterceptor, type SessionLostReason } from "$lib/api/http/interceptors/sessionLost";
import { goto } from "$app/navigation";
import { resolve } from "$app/paths";
import { networkReachabilityInterceptor } from "$lib/api/http/interceptors/networkReachability";

export const [getAppContext, setAppContext] = createContext<AppStoreType>();

/** Where to send the customer once the API says the session is gone. */
const leaveSession = (reason: SessionLostReason) => {
    if (reason === "expired") {
        goto(`${resolve("/scan-error")}?reason=expired`, { replaceState: true });
    } else if (location.pathname !== resolve("/") && location.pathname !== resolve("/scan-error")) {
        goto(resolve("/"), { replaceState: true });
    }
};

export const initAppContext = () => {
    // Assigned below; the interceptor only runs after a request, by then it exists.
    let userStore: UserStore;

    const httpClient = new AxiosHttpClient({
        baseURL: apiUrls.foodServer,
        timeout: 10000,
        interceptors: [
            createSessionLostInterceptor((reason) => {
                userStore.signOut();
                leaveSession(reason);
            }),
            networkReachabilityInterceptor,
        ],
    });

    const foodServiceApi = new FoodServiceApi(httpClient);

    const runtimeDataStore = new RuntimeDataStore<RuntimeDataType>();

    const socketEventHandlers: SocketEventHandlersType = {
        "customer.orders.updated": data => runtimeDataStore.setData("ordersStatus", data),
        "customer.orders.executionTimeChanged": data => runtimeDataStore.setData("executionTime", data),
    };

    // Connected by UserStore once the session is confirmed (the handshake needs the cookie).
    const socket = io(apiUrls.customersSocketNamespace, { autoConnect: false });
    const messagesApiProvider = new MessagesApiProvider(socket, socketEventHandlers);

    userStore = new UserStore(foodServiceApi, messagesApiProvider);
    const branchStore = new BranchStore(userStore, foodServiceApi);
    const ordersStore = new OrdersStore(runtimeDataStore, userStore, foodServiceApi);

    const appStore: AppStoreType = {
        user: userStore,
        orders: ordersStore,
        branch: branchStore,
    };

    setAppContext(appStore);

    return appStore;
};
