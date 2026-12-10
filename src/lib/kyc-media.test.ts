import { beforeEach, describe, expect, it, vi } from "vitest";

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: invokeMock } },
}));

import { getKycSignedMedia } from "./kyc-media";

const verificationId = "32000000-0000-4000-8000-000000000001";
const signedUrl = "https://dmwvdyhmcgxzgcxhseur.supabase.co/storage/v1/object/sign/kyc-documents/user/kyc/identity.jpg?token=test";

describe("getKycSignedMedia", () => {
  beforeEach(() => invokeMock.mockReset());

  it("requests only the selected media for a valid verification", async () => {
    invokeMock.mockResolvedValue({ data: { signedUrl, expiresIn: 300 }, error: null });

    await expect(getKycSignedMedia(verificationId, "id_photo")).resolves.toBe(signedUrl);
    expect(invokeMock).toHaveBeenCalledWith("kyc-media", {
      body: { verification_id: verificationId, media_type: "id_photo" },
    });
  });

  it("rejects malformed verification IDs before making a request", async () => {
    await expect(getKycSignedMedia("not-a-uuid", "id_photo")).rejects.toThrow();
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("rejects unsupported media types before making a request", async () => {
    await expect(getKycSignedMedia(verificationId, "document" as never)).rejects.toThrow();
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("rejects missing signed URLs", async () => {
    invokeMock.mockResolvedValue({ data: { expiresIn: 300 }, error: null });
    await expect(getKycSignedMedia(verificationId, "selfie_photo")).rejects.toThrow();
  });

  it("rejects non-HTTPS or non-private-bucket URLs", async () => {
    invokeMock.mockResolvedValue({
      data: { signedUrl: "http://example.com/document.jpg", expiresIn: 300 },
      error: null,
    });
    await expect(getKycSignedMedia(verificationId, "selfie_photo")).rejects.toThrow();
  });

  it("rejects signed URLs from a different Supabase project", async () => {
    invokeMock.mockResolvedValue({
      data: {
        signedUrl: "https://another-project.supabase.co/storage/v1/object/sign/kyc-documents/user/kyc/identity.jpg?token=test",
        expiresIn: 300,
      },
      error: null,
    });
    await expect(getKycSignedMedia(verificationId, "id_photo")).rejects.toThrow();
  });

  it("does not expose raw backend errors to the UI", async () => {
    invokeMock.mockResolvedValue({ data: null, error: new Error("sensitive backend detail") });
    await expect(getKycSignedMedia(verificationId, "id_photo"))
      .rejects.toThrow("تعذر فتح مستند التحقق بأمان.");
  });
});
