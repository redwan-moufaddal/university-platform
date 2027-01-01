import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App } from "./App";

describe("students app foundation", () => {
  it("renders its empty application shell", () => {
    render(<App />);

    expect(
      screen.getByRole("heading", { name: "Students portal" }),
    ).toBeTruthy();
  });
});
