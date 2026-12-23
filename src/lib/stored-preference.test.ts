import { afterEach, describe, expect, it, vi } from "vitest";

import { storedPreference } from "@/lib/stored-preference";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("storedPreference", () => {
  it("guarda, avisa y olvida", () => {
    const preference = storedPreference("prueba");
    const listener = vi.fn();
    const stop = preference.subscribe(listener);
    expect(preference.read()).toBeNull();

    preference.save("a");
    expect(preference.read()).toBe("a");
    expect(localStorage.getItem("prueba")).toBe("a");
    preference.save(null);
    expect(preference.read()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);

    stop();
    preference.save("b");
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("con el almacenamiento bloqueado vale mientras dura la página", () => {
    const blocked = () => {
      throw new DOMException("bloqueado", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    const preference = storedPreference("prueba");
    preference.save("a");
    expect(preference.read()).toBe("a");
  });
});
