/** The queue as a customer's screen shows it: order numbers in progress and ready. */
export interface QueueStatus {
    inProgress: string[];
    ready: string[];
    waitingTime?: number;
}
