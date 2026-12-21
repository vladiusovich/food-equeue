import type OrdersStatus from "$lib/types/OrdersStatus";
import type { IHttpClient } from "../http/httpClient/IHttpClient";

class FoodServiceApi {
    private httpClient: IHttpClient;

    constructor(httpClient: IHttpClient) {
        this.httpClient = httpClient;
    }

    public async fetchBranches(request: { id: string }) {
        const d = await this.httpClient.request<Branch>({
            method: "GET",
            url: "/branches",
            cacheTimeInSeconds: 3600,
            params: request,
        });

        return d.data;
    }

    /** The order of the receipt this browser scanned; the API identifies it by the session cookie. */
    public async fetchCustomerOrder() {
        const d = await this.httpClient.request<CustomerOrderInfo>({
            method: "GET",
            url: "/customer/order",
        });

        return d.data;
    }

    public async fetchOrders() {
        const d = await this.httpClient.request<OrdersStatus>({
            method: "GET",
            cacheTimeInSeconds: 60,
            url: "/orders",
        });

        return d.data;
    }
}

export default FoodServiceApi;
