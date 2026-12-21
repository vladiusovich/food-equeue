import { readCookie } from "./session.cookie";

describe("readCookie", () => {
    it("finds a cookie among others", () => {
        expect(readCookie("a=1; eq_session=abc_-9; b=2", "eq_session")).toBe("abc_-9");
    });

    it("does not match by prefix", () => {
        expect(readCookie("eq_session_old=x", "eq_session")).toBeUndefined();
    });

    it("decodes the value", () => {
        expect(readCookie("eq_session=a%2Fb", "eq_session")).toBe("a/b");
    });

    it("handles a missing header and malformed values", () => {
        expect(readCookie(undefined, "eq_session")).toBeUndefined();
        expect(readCookie("eq_session=%E0%A4%A", "eq_session")).toBeUndefined();
    });
});
