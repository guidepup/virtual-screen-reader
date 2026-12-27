import { Virtual, virtual } from "../../src/index.js";
import { version } from "../../package.json";

describe("Detection", () => {
  it("should return true for Virtual being a supported screen reader for the OS", () => {
    expect(virtual.detect()).toBeTruthy();
  });

  it("should return false for Virtual being the default screen reader for the OS", () => {
    expect(virtual.default()).toBeFalsy();
  });
});

describe("Static Detection", () => {
  it("should return true for Virtual being a supported screen reader for the OS", () => {
    expect(Virtual.detect()).toBeTruthy();
  });

  it("should return false for Virtual being the default screen reader for the OS", () => {
    expect(Virtual.default()).toBeFalsy();
  });
});

describe("Metadata", () => {
  it("should return the screen reader name", () => {
    expect(virtual.name).toBe("Virtual");
  });

  it("should return the package version", () => {
    expect(virtual.version).toBe(version);
  });
});
