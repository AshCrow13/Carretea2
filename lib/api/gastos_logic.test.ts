import { describe, expect, it } from "vitest";
import { CalculoDivision } from "./gastos_logic";

describe("CalculoDivision", () => {
  it("divide equitativamente ajustando centavos restantes", () => {
    const res = CalculoDivision({
      monto_total: 100,
      consumidoresID: ["a", "b", "c"],
      tipo_division: "equitativo",
    });

    expect(res).toEqual([
      { contacto_id: "a", parte: 33.34 },
      { contacto_id: "b", parte: 33.33 },
      { contacto_id: "c", parte: 33.33 },
    ]);
    const suma = res.reduce((acc, r) => acc + r.parte, 0);
    expect(Number(suma.toFixed(2))).toBe(100);
  });

  it("valida montos_exactos exactamente iguales al total", () => {
    const res = CalculoDivision({
      monto_total: 1500,
      consumidoresID: ["a", "b"],
      tipo_division: "montos_exactos",
      montosExactos: { a: 1000, b: 500 },
    });

    expect(res).toEqual([
      { contacto_id: "a", parte: 1000 },
      { contacto_id: "b", parte: 500 },
    ]);

    expect(() =>
      CalculoDivision({
        monto_total: 1500,
        consumidoresID: ["a", "b"],
        tipo_division: "montos_exactos",
        montosExactos: { a: 1000, b: 400 },
      }),
    ).toThrow();
  });

  it("divide porcentualmente incluyendo decimales y rechaza 100.4%", () => {
    const res = CalculoDivision({
      monto_total: 1000,
      consumidoresID: ["a", "b", "c"],
      tipo_division: "porcentual",
      montosExactos: { a: 33.33, b: 33.33, c: 33.34 },
    });

    const suma = res.reduce((acc, r) => acc + r.parte, 0);
    expect(Number(suma.toFixed(2))).toBe(1000);

    expect(() =>
      CalculoDivision({
        monto_total: 1000,
        consumidoresID: ["a", "b"],
        tipo_division: "porcentual",
        montosExactos: { a: 50.4, b: 50 },
      }),
    ).toThrow();
  });

  it("divide por_cuotas proporcionalmente", () => {
    const res = CalculoDivision({
      monto_total: 100,
      consumidoresID: ["a", "b"],
      tipo_division: "por_cuotas",
      montosExactos: { a: 3, b: 1 },
    });

    expect(res).toEqual([
      { contacto_id: "a", parte: 75 },
      { contacto_id: "b", parte: 25 },
    ]);
  });

  it("falla si no hay consumidores", () => {
    expect(() =>
      CalculoDivision({
        monto_total: 100,
        consumidoresID: [],
        tipo_division: "equitativo",
      }),
    ).toThrow();
  });

  it("rechaza porcentajes <= 0 por consumidor en porcentual", () => {
    expect(() =>
      CalculoDivision({
        monto_total: 1000,
        consumidoresID: ["a", "b"],
        tipo_division: "porcentual",
        montosExactos: { a: 100, b: 0 },
      }),
    ).toThrow();

    expect(() =>
      CalculoDivision({
        monto_total: 1000,
        consumidoresID: ["a", "b"],
        tipo_division: "porcentual",
        montosExactos: { a: 110, b: -10 },
      }),
    ).toThrow();
  });

  it("rechaza partes <= 0 por consumidor en por_cuotas", () => {
    expect(() =>
      CalculoDivision({
        monto_total: 100,
        consumidoresID: ["a", "b"],
        tipo_division: "por_cuotas",
        montosExactos: { a: 2, b: 0 },
      }),
    ).toThrow();

    expect(() =>
      CalculoDivision({
        monto_total: 100,
        consumidoresID: ["a", "b"],
        tipo_division: "por_cuotas",
        montosExactos: { a: 2, b: -1 },
      }),
    ).toThrow();
  });
});
