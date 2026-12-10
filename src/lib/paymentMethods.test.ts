import { describe, expect, it } from "vitest";
import { getPublicPaymentDetails } from "./paymentMethods";

describe("getPublicPaymentDetails", () => {
  it("returns only explicitly approved public payment fields", () => {
    expect(getPublicPaymentDetails({
      account_number: "123456",
      account_name: "Xpro",
      secret_key: "do-not-show",
      api_token: "do-not-show",
      custom_internal_note: "do-not-show",
      wallet_number: 100200,
    })).toEqual([
      ["account_number", "رقم الحساب", "123456"],
      ["account_name", "اسم الحساب", "Xpro"],
      ["wallet_number", "رقم المحفظة", "100200"],
    ]);
  });

  it("returns an empty list for non-object values", () => {
    expect(getPublicPaymentDetails("private")).toEqual([]);
    expect(getPublicPaymentDetails(null)).toEqual([]);
    expect(getPublicPaymentDetails(["123"])).toEqual([]);
  });
});
