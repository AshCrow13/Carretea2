import { describe, expect, it } from "vitest";
import {
  esTelefonoValido,
  formatearTelefonoVisual,
  normalizarTelefono,
} from "./telefono";

describe("telefono utils", () => {
  it("normaliza teléfonos chilenos e internacionales a E.164", () => {
    expect(normalizarTelefono("9 1234 5678")).toBe("+56912345678");
    expect(normalizarTelefono("912345678")).toBe("+56912345678");
    expect(normalizarTelefono("56912345678")).toBe("+56912345678");
    expect(normalizarTelefono("+56 9 1234 5678")).toBe("+56912345678");
    expect(normalizarTelefono("+54 9 11 1234 5678")).toBe("+5491112345678");
  });

  it("valida formato E.164", () => {
    expect(esTelefonoValido("+56912345678")).toBe(true);
    expect(esTelefonoValido("912345678")).toBe(false);
    expect(esTelefonoValido("+56123")).toBe(false);
  });

  it("formatea visualmente teléfonos chilenos", () => {
    expect(formatearTelefonoVisual("912345678")).toBe("+56 9 1234 5678");
    expect(formatearTelefonoVisual("+56912345678")).toBe("+56 9 1234 5678");
    expect(formatearTelefonoVisual("")).toBe("");
  });
});
