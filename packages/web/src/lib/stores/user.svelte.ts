import type FoodServiceApi from "$lib/api/requests/FoodServiceApi";
import type MessagesApiProvider from "$lib/api/socketApiListner/MessagesApiProvider";
import { isUnauthorized } from "$lib/api/http/interceptors/sessionLost";

/**
 * `unknown` until the first answer from the API. The session itself lives in an
 * HttpOnly cookie the app can't read: GET /customer/order is the only way to know.
 */
export type SessionStatus = "unknown" | "active" | "none";

export class UserStore {
    private foodServiceApi: FoodServiceApi;
    private messagesApiProvider: MessagesApiProvider;
    private pending: Promise<void> | undefined;

    public orderInfo = $state.raw<CustomerOrderInfo | undefined>(undefined);
    public session = $state<SessionStatus>("unknown");

    public isLoggedIn = $derived(this.session === "active");
    public orderId = $derived(this.orderInfo?.orderId);
    public branchId = $derived(this.orderInfo?.branchId);

    constructor (foodServiceApi: FoodServiceApi, messagesApiProvider: MessagesApiProvider) {
        this.foodServiceApi = foodServiceApi;
        this.messagesApiProvider = messagesApiProvider;
    }

    /** Loads the scanned order; concurrent callers share one request. */
    fetch (): Promise<void> {
        this.pending ??= this.load().finally(() => {
            this.pending = undefined;
        });

        return this.pending;
    }

    /** Called when the API answers 401 (see createSessionLostInterceptor). */
    signOut (): void {
        this.orderInfo = undefined;
        this.session = "none";
        this.messagesApiProvider.disconnect();
    }

    private async load (): Promise<void> {
        try {
            this.orderInfo = await this.foodServiceApi.fetchCustomerOrder();
            this.session = "active";
            this.messagesApiProvider.connect();
        } catch (error) {
            // A 401 has already been handled by the interceptor; anything else
            // (network down) leaves the status as it was.
            if (!isUnauthorized(error)) {
                console.error("Failed to load the order:", error);
            }
        }
    }
}

export default UserStore;
