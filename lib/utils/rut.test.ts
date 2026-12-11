import { describe, expect, it } from "vitest";
import { formatearRut, limpiarRut, validarRut } from "./rut";

describe("rut utils", () => {
  it("limpia y formatea RUTs correctamente", () => {
    expect(limpiarRut("12.345.678-k")).toBe("12345678K");
    expect(formatearRut("12345678k")).toBe("12.345.678-K");
    expect(formatearRut("1")).toBe("1");
  });

  it("valida RUTs chilenos válidos (numérico y K)", () => {
    expect(validarRut("11.111.111-1")).toBe(true);
    expect(validarRut("76.123.456-8")).toBe(false);
    expect(validarRut("12.345.678-5")).toBe(true);
    expect(validarRut("10.000.001-6")).toBe(true);
    expect(validarRut("10.000.001-9")).toBe(false);
    expect(validarRut("21.482.583-K")).toBe(true);
    expect(validarRut("21.482.583-0")).toBe(false);
    expect(validarRut("10.506.920-0")).toBe(true);
    expect(validarRut("11.111.112-K")).toBe(true);
  });

  it("rechaza entradas inválidas", () => {
    expect(validarRut("")).toBe(false);
    expect(validarRut("0-0")).toBe(false);
    expect(validarRut("11.111.111-2")).toBe(false);
  });
});
