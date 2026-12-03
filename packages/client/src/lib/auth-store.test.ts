import { beforeEach, describe, expect, it } from "vitest";
import { extractSSOToken, useAuthStore } from "./auth-store";

const user = {
  empcloudUserId: 42,
  empcloudOrgId: 7,
  role: "employee",
  email: "learner@example.com",
  firstName: "Lena",
  lastName: "Learner",
  orgName: "Example Org",
};

beforeEach(() => {
  useAuthStore.setState({
    user: null,
    accessToken: null,
    refreshToken: null,
    isAuthenticated: false,
  });
});

describe("auth store", () => {
  it("persists a successful authenticated session", () => {
    useAuthStore.getState().login(user, {
      accessToken: "access-token",
      refreshToken: "refresh-token",
    });

    expect(useAuthStore.getState()).toMatchObject({
      user,
      accessToken: "access-token",
      refreshToken: "refresh-token",
      isAuthenticated: true,
    });
    expect(localStorage.getItem("access_token")).toBe("access-token");
    expect(localStorage.getItem("refresh_token")).toBe("refresh-token");
  });

  it("restores a valid stored session", () => {
    localStorage.setItem("access_token", "stored-token");
    localStorage.setItem("refresh_token", "stored-refresh");
    localStorage.setItem("user", JSON.stringify(user));

    useAuthStore.getState().loadFromStorage();

    expect(useAuthStore.getState()).toMatchObject({
      user,
      accessToken: "stored-token",
      refreshToken: "stored-refresh",
      isAuthenticated: true,
    });
  });

  it("removes invalid stored identity data instead of authenticating", () => {
    localStorage.setItem("access_token", "stored-token");
    localStorage.setItem("refresh_token", "stored-refresh");
    localStorage.setItem("user", "{invalid json");

    useAuthStore.getState().loadFromStorage();

    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem("refresh_token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("extracts an SSO token and immediately scrubs it from browser history", () => {
    window.history.replaceState(
      {},
      "",
      "/login?sso_token=signed-token&return_url=https%3A%2F%2Fcloud.example.com%2Fhome",
    );

    expect(extractSSOToken()).toBe("signed-token");
    expect(window.location.pathname).toBe("/login");
    expect(window.location.search).toBe("");
    expect(localStorage.getItem("sso_source")).toBe("empcloud");
    expect(localStorage.getItem("empcloud_return_url")).toBe(
      "https://cloud.example.com/home",
    );
  });
});
