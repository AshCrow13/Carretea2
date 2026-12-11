import { describe, expect, it } from "vitest";

import { calcularBalances, simplificarDeudas } from "./balances";

describe("calcularBalances", () => {
  it("calcula saldos netos con un pagador y varios consumidores", () => {
    const balances = calcularBalances(
      [{ contacto_id: "a", monto_aportado: 100 }],
      [
        { contacto_id: "a", parte: 25 },
        { contacto_id: "b", parte: 75 },
      ],
    );

    expect(balances).toEqual([
      { contactoId: "a", balance: 75 },
      { contactoId: "b", balance: -75 },
    ]);
  });

  it("descuenta pagos saldados completos y parciales", () => {
    const balances = calcularBalances(
      [{ contacto_id: "a", monto_aportado: 100 }],
      [
        { contacto_id: "a", parte: 25 },
        { contacto_id: "b", parte: 75 },
      ],
      [{ deudor_id: "b", acreedor_id: "a", monto: 40 }],
    );

    expect(balances).toEqual([
      { contactoId: "a", balance: 35 },
      { contactoId: "b", balance: -35 },
    ]);
  });

  it("mantiene precisión con decimales y centavos", () => {
    const balances = calcularBalances(
      [{ contacto_id: "a", monto_aportado: 100 }],
      [
        { contacto_id: "a", parte: 33.34 },
        { contacto_id: "b", parte: 33.33 },
        { contacto_id: "c", parte: 33.33 },
      ],
    );

    expect(balances).toEqual([
      { contactoId: "a", balance: 66.66 },
      { contactoId: "b", balance: -33.33 },
      { contactoId: "c", balance: -33.33 },
    ]);
  });
});

describe("simplificarDeudas", () => {
  it("genera transferencias mínimas entre deudores y acreedores", () => {
    const deudas = simplificarDeudas([
      { contactoId: "a", balance: 75 },
      { contactoId: "b", balance: -25 },
      { contactoId: "c", balance: -50 },
    ]);

    expect(deudas).toEqual([
      { deudorId: "c", acreedorId: "a", monto: 50 },
      { deudorId: "b", acreedorId: "a", monto: 25 },
    ]);
  });

  it("simplifica múltiples deudores y múltiples acreedores", () => {
    const deudas = simplificarDeudas([
      { contactoId: "a1", balance: 60 },
      { contactoId: "a2", balance: 40 },
      { contactoId: "d1", balance: -70 },
      { contactoId: "d2", balance: -30 },
    ]);

    expect(deudas).toEqual([
      { deudorId: "d1", acreedorId: "a1", monto: 60 },
      { deudorId: "d1", acreedorId: "a2", monto: 10 },
      { deudorId: "d2", acreedorId: "a2", monto: 30 },
    ]);
  });

  it("no genera deudas cuando el balance ya está saldado", () => {
    expect(
      simplificarDeudas([
        { contactoId: "a", balance: 0 },
        { contactoId: "b", balance: 0 },
      ]),
    ).toEqual([]);
  });
});
