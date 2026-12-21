import { calculateAverage, calculateDeltaInMinutes, calculateMedian } from "./execution-time.calculator";

const at = (minutes: number) => new Date(Date.UTC(2024, 0, 1, 12, minutes));
const order = (createdMin: number, readyMin?: number) => ({
    createdAt: at(createdMin),
    readyAt: readyMin === undefined ? undefined : at(readyMin),
});

describe("calculateDeltaInMinutes", () => {
    it("returns 0 if readyAt is undefined", () => {
        expect(calculateDeltaInMinutes(new Date())).toBe(0);
    });

    it("returns the difference in minutes", () => {
        expect(calculateDeltaInMinutes(at(0), at(5))).toBe(5);
    });
});

describe("calculateMedian", () => {
    it("returns the middle value for an odd number of elements", () => {
        expect(calculateMedian([order(0, 7), order(0, 5), order(0, 6)])).toBe(6);
    });

    it("averages the two middle values for an even number of elements", () => {
        expect(calculateMedian([order(0, 4), order(0, 5), order(0, 7), order(0, 10)])).toBe(6);
    });

    it("returns the only value for one element", () => {
        expect(calculateMedian([order(0, 5)])).toBe(5);
    });

    it("returns NaN for an empty array", () => {
        expect(calculateMedian([])).toBeNaN();
    });
});

describe("calculateAverage", () => {
    it("ignores orders that are not ready yet and rounds the result", () => {
        expect(calculateAverage([order(0, 5), order(0, 6), order(0)])).toBe(6); // (5 + 6) / 2 = 5.5 → 6
    });
});
